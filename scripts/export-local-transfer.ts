import { execFileSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import Database from "better-sqlite3";
import { getDataDir, getDb, usingRemoteDatabase } from "../src/server/db";

const ARCHIVE_FORMAT = "web-hug-local-transfer";
const ARCHIVE_VERSION = 1;

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function verifyDatabase(path: string) {
  const db = new Database(path, { readonly: true });
  try {
    const integrity = db.pragma("integrity_check") as Array<{ integrity_check: string }>;
    if (integrity.length !== 1 || integrity[0]?.integrity_check !== "ok") {
      throw new Error("SQLite 무결성 검사에 실패했습니다.");
    }
    const tables = new Set((db.prepare("select name from sqlite_master where type = 'table'").all() as Array<{ name: string }>).map((row) => row.name));
    for (const required of ["users", "training_sessions", "training_records"]) {
      if (!tables.has(required)) throw new Error(`필수 테이블이 없습니다: ${required}`);
    }
    return {
      users: (db.prepare("select count(*) as count from users").get() as { count: number }).count,
      sessions: (db.prepare("select count(*) as count from training_sessions").get() as { count: number }).count,
      records: (db.prepare("select count(*) as count from training_records").get() as { count: number }).count,
    };
  } finally {
    db.close();
  }
}

async function main() {
  loadEnvConfig(process.cwd());
  if (usingRemoteDatabase()) {
    throw new Error("이 명령은 로컬 SQLite 전용입니다. Turso 데이터는 Turso의 dump 기능을 사용하세요.");
  }

  const root = process.cwd();
  const createdAt = new Date().toISOString();
  const fileStamp = stamp();
  const defaultArchive = resolve(root, "tmp", "transfers", `web-hug-transfer-${fileStamp}.tar.gz`);
  const archivePath = resolve(process.argv[2] || defaultArchive);
  const stagingParent = resolve(root, "tmp", "transfers");
  await mkdir(dirname(archivePath), { recursive: true });
  await mkdir(stagingParent, { recursive: true });
  const staging = await mkdtemp(resolve(stagingParent, ".export-"));

  try {
    const databasePath = resolve(staging, "web-hug.db");
    await getDb().backup(databasePath);
    const portableDatabase = new Database(databasePath);
    try {
      portableDatabase.pragma("journal_mode = DELETE");
    } finally {
      portableDatabase.close();
    }
    const counts = verifyDatabase(databasePath);
    await rm(`${databasePath}-wal`, { force: true });
    await rm(`${databasePath}-shm`, { force: true });
    const dataDir = getDataDir();
    const uploads = resolve(dataDir, "uploads");
    const credential = resolve(dataDir, "bootstrap-admin.txt");
    if (existsSync(uploads)) await cp(uploads, resolve(staging, "uploads"), { recursive: true });
    if (existsSync(credential)) await cp(credential, resolve(staging, "bootstrap-admin.txt"));

    const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8")) as { version?: string };
    await writeFile(resolve(staging, "manifest.json"), JSON.stringify({
      format: ARCHIVE_FORMAT,
      archiveVersion: ARCHIVE_VERSION,
      appVersion: packageJson.version || "unknown",
      createdAt,
      counts,
      includesUploads: existsSync(uploads),
      includesBootstrapCredential: existsSync(credential),
    }, null, 2));

    execFileSync("tar", ["-czf", archivePath, "-C", staging, "."], { stdio: "inherit" });
    chmodSync(archivePath, 0o600);
    console.log(`[Web-HUG] 로컬 전송 파일 생성 완료: ${archivePath}`);
    console.log(`[Web-HUG] 계정 ${counts.users}개, 진행·종료 세션 ${counts.sessions}개, 종료 기록 ${counts.records}개`);
    console.log("[Web-HUG] 민감한 계정 데이터가 포함되어 있습니다. AirDrop, 암호화 USB 등으로만 옮기고 Git에 올리지 마세요.");
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("[Web-HUG] 로컬 전송 파일 생성 실패", error);
  process.exit(1);
});
