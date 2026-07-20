import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { getDataDir, getDb } from "../src/server/db";

async function main() {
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
