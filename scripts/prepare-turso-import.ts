import Database from "better-sqlite3";
import { chmod, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { getDb, usingRemoteDatabase } from "../src/server/db";

async function main() {
  if (usingRemoteDatabase()) {
    throw new Error("TURSO_DATABASE_URL을 해제한 로컬 환경에서 실행하세요.");
  }

  const outputDir = resolve("tmp");
  const outputPath = resolve(outputDir, "web-hug-turso-import.db");
  await mkdir(outputDir, { recursive: true });
  await rm(outputPath, { force: true });
  await getDb().backup(outputPath);

  const snapshot = new Database(outputPath);
  try {
    snapshot.pragma("journal_mode = DELETE");
    const result = snapshot.pragma("integrity_check", { simple: true });
    if (result !== "ok") throw new Error(`SQLite 무결성 검사 실패: ${String(result)}`);
  } finally {
    snapshot.close();
  }

  await chmod(outputPath, 0o600);
  console.log(`[Web-HUG] Turso 이전용 DB 생성 완료: ${outputPath}`);
  console.log("[Web-HUG] 이 파일에는 계정 해시와 훈련 기록이 포함됩니다. Git에 추가하지 마세요.");
}

main().catch((error) => {
  console.error("[Web-HUG] Turso 이전 파일 생성 실패", error);
  process.exit(1);
});
