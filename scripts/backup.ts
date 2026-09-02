import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { getDataDir, getDb, usingRemoteDatabase } from "../src/server/db";

async function main() {
  loadEnvConfig(process.cwd());
  if (usingRemoteDatabase()) {
    throw new Error("Turso 데이터베이스는 Turso 대시보드 또는 CLI의 백업/덤프 기능으로 백업하세요.");
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dataDir = getDataDir();
  const destination = resolve(dataDir, "backups", stamp);
  await mkdir(destination, { recursive: true });
  await getDb().backup(resolve(destination, "web-hug.db"));

  const uploads = resolve(dataDir, "uploads");
  if (existsSync(uploads)) await cp(uploads, resolve(destination, "uploads"), { recursive: true });
  console.log(`[Web-HUG] 백업 완료: ${destination}`);
}

main().catch((error) => {
  console.error("[Web-HUG] 백업 실패", error);
  process.exit(1);
});
