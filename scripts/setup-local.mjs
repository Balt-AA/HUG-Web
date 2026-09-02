import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const envPath = resolve(root, ".env.local");
const envExamplePath = resolve(root, ".env.example");
const lanMode = process.argv.includes("--lan");
const major = Number(process.versions.node.split(".")[0]);

if (!Number.isInteger(major) || major < 24 || major >= 27) {
  console.error(`[Web-HUG] Node.js 24~26 버전이 필요합니다. 현재 버전: ${process.version}`);
  process.exit(1);
}

if (!existsSync(envPath)) {
  copyFileSync(envExamplePath, envPath);
  console.log("[Web-HUG] .env.local을 생성했습니다.");
}

if (lanMode) {
  const current = readFileSync(envPath, "utf8");
  const next = /^WEBHUG_HOST=.*$/m.test(current)
    ? current.replace(/^WEBHUG_HOST=.*$/m, "WEBHUG_HOST=0.0.0.0")
    : `${current.trimEnd()}\nWEBHUG_HOST=0.0.0.0\n`;
  if (next !== current) writeFileSync(envPath, next, "utf8");
  console.log("[Web-HUG] 같은 네트워크의 다른 기기에서 접속할 수 있도록 LAN 모드를 설정했습니다.");
}

const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(args) {
  console.log(`\n[Web-HUG] npm ${args.join(" ")}`);
  const result = spawnSync(npm, args, { cwd: root, stdio: "inherit", env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(["ci"]);
run(["test"]);
run(["run", "build"]);

console.log("\n[Web-HUG] 로컬 실행 준비가 끝났습니다.");
console.log("[Web-HUG] 시작: npm start");
console.log(`[Web-HUG] 접속: http://${lanMode ? "이 컴퓨터의 IP" : "127.0.0.1"}:3000`);
console.log("[Web-HUG] 최초 관리자 정보: data/bootstrap-admin.txt (첫 서버 시작 후 생성)");
