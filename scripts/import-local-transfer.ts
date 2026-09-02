import { execFileSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { basename, posix, resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import Database from "better-sqlite3";
import { getDataDir, usingRemoteDatabase } from "../src/server/db";

const ARCHIVE_FORMAT = "web-hug-local-transfer";
const ARCHIVE_VERSION = 1;

interface TransferManifest {
  format: string;
  archiveVersion: number;
  createdAt: string;
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function verifyArchiveEntries(archivePath: string) {
  const entries = execFileSync("tar", ["-tzf", archivePath], { encoding: "utf8" }).split("\n").filter(Boolean);
  for (const entry of entries) {
    const clean = entry.replace(/^\.\//, "").replace(/\/$/, "");
    if (!clean) continue;
    const normalized = posix.normalize(clean.replaceAll("\\", "/"));
    const allowed = normalized === "manifest.json"
      || normalized === "web-hug.db"
      || normalized === "bootstrap-admin.txt"
      || normalized === "uploads"
      || normalized.startsWith(`uploads/`);
    const absoluteWindowsPath = /^[A-Za-z]:\//.test(normalized);
    if (posix.isAbsolute(normalized) || absoluteWindowsPath || normalized === ".." || normalized.startsWith("../") || !allowed) {
      throw new Error(`허용되지 않은 전송 파일 항목입니다: ${entry}`);
    }
  }
}

function verifyDatabase(path: string) {
  const db = new Database(path, { readonly: true });
  try {
    const integrity = db.pragma("integrity_check") as Array<{ integrity_check: string }>;
    if (integrity.length !== 1 || integrity[0]?.integrity_check !== "ok") throw new Error("SQLite 무결성 검사에 실패했습니다.");
    const tables = new Set((db.prepare("select name from sqlite_master where type = 'table'").all() as Array<{ name: string }>).map((row) => row.name));
    for (const required of ["users", "login_sessions", "training_sessions", "training_records"]) {
      if (!tables.has(required)) throw new Error(`필수 테이블이 없습니다: ${required}`);
    }
  } finally {
    db.close();
  }
}

async function assertServerStopped() {
  if (process.env.WEBHUG_ALLOW_LIVE_IMPORT === "1") return;
  const port = Number(process.env.PORT || 3000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 800);
  let running = false;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: controller.signal });
    running = response.ok;
  } catch {
    running = false;
  } finally {
    clearTimeout(timer);
  }
  if (running) throw new Error(`포트 ${port}에서 Web-HUG가 실행 중입니다. 서버를 Ctrl+C로 종료한 뒤 다시 복원하세요.`);
}

async function backupCurrentData(dataDir: string, backupDir: string) {
  const databasePath = resolve(dataDir, "web-hug.db");
  const uploads = resolve(dataDir, "uploads");
  const credential = resolve(dataDir, "bootstrap-admin.txt");
  await mkdir(backupDir, { recursive: true });
  if (existsSync(databasePath)) {
    const db = new Database(databasePath);
    try {
      db.pragma("wal_checkpoint(TRUNCATE)");
      await db.backup(resolve(backupDir, "web-hug.db"));
    } finally {
      db.close();
    }
  }
  if (existsSync(uploads)) await cp(uploads, resolve(backupDir, "uploads"), { recursive: true });
  if (existsSync(credential)) await cp(credential, resolve(backupDir, "bootstrap-admin.txt"));
}

async function main() {
  loadEnvConfig(process.cwd());
  if (usingRemoteDatabase()) throw new Error("이 명령은 로컬 SQLite 전용입니다. TURSO_DATABASE_URL을 해제한 뒤 사용하세요.");
  const archiveArg = process.argv[2];
  if (!archiveArg) throw new Error("사용법: npm run transfer:import -- /전송파일/web-hug-transfer-날짜.tar.gz");
  const archivePath = resolve(archiveArg);
  if (!existsSync(archivePath)) throw new Error(`전송 파일을 찾을 수 없습니다: ${archivePath}`);
  await assertServerStopped();
  verifyArchiveEntries(archivePath);

  const root = process.cwd();
  const tempParent = resolve(root, "tmp", "transfers");
  await mkdir(tempParent, { recursive: true });
  const staging = await mkdtemp(resolve(tempParent, ".import-"));
  try {
    execFileSync("tar", ["-xzf", archivePath, "-C", staging], { stdio: "inherit" });
    const manifest = JSON.parse(await readFile(resolve(staging, "manifest.json"), "utf8")) as TransferManifest;
    if (manifest.format !== ARCHIVE_FORMAT || manifest.archiveVersion !== ARCHIVE_VERSION) {
      throw new Error("지원하지 않는 Web-HUG 전송 파일입니다.");
    }
    const importedDatabase = resolve(staging, "web-hug.db");
    if (!existsSync(importedDatabase)) throw new Error("전송 파일에 web-hug.db가 없습니다.");
    verifyDatabase(importedDatabase);

    const dataDir = getDataDir();
    await mkdir(dataDir, { recursive: true, mode: 0o700 });
    const backupDir = resolve(dataDir, "backups", `pre-import-${stamp()}`);
    await backupCurrentData(dataDir, backupDir);

    const incomingDatabase = resolve(dataDir, ".web-hug.db.incoming");
    const incomingUploads = resolve(dataDir, ".uploads.incoming");
    const incomingCredential = resolve(dataDir, ".bootstrap-admin.txt.incoming");
    await rm(incomingDatabase, { force: true });
    await rm(incomingUploads, { recursive: true, force: true });
    await rm(incomingCredential, { force: true });
    await cp(importedDatabase, incomingDatabase);
    chmodSync(incomingDatabase, 0o600);

    const prepared = new Database(incomingDatabase);
    try {
      prepared.pragma("journal_mode = DELETE");
      prepared.pragma("foreign_keys = ON");
      prepared.prepare("delete from login_sessions").run();
      const integrity = prepared.pragma("integrity_check") as Array<{ integrity_check: string }>;
      if (integrity[0]?.integrity_check !== "ok") throw new Error("복원 준비 중 DB 무결성 검사에 실패했습니다.");
    } finally {
      prepared.close();
    }

    const importedUploads = resolve(staging, "uploads");
    if (existsSync(importedUploads)) await cp(importedUploads, incomingUploads, { recursive: true });
    const importedCredential = resolve(staging, "bootstrap-admin.txt");
    if (existsSync(importedCredential)) {
      await cp(importedCredential, incomingCredential);
      chmodSync(incomingCredential, 0o600);
    }

    const targetDatabase = resolve(dataDir, "web-hug.db");
    await rm(targetDatabase, { force: true });
    await rm(`${targetDatabase}-wal`, { force: true });
    await rm(`${targetDatabase}-shm`, { force: true });
    await rename(incomingDatabase, targetDatabase);
    chmodSync(targetDatabase, 0o600);

    const targetUploads = resolve(dataDir, "uploads");
    await rm(targetUploads, { recursive: true, force: true });
    if (existsSync(incomingUploads)) await rename(incomingUploads, targetUploads);
    const targetCredential = resolve(dataDir, "bootstrap-admin.txt");
    await rm(targetCredential, { force: true });
    if (existsSync(incomingCredential)) await rename(incomingCredential, targetCredential);

    console.log(`[Web-HUG] 데이터 복원 완료: ${basename(archivePath)}`);
    console.log(`[Web-HUG] 기존 데이터 백업: ${backupDir}`);
    console.log("[Web-HUG] 기존 계정 비밀번호로 로그인할 수 있습니다. 보안을 위해 이전 로그인 세션은 모두 해제했습니다.");
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("[Web-HUG] 로컬 데이터 복원 실패", error);
  process.exit(1);
});
