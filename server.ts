import { createServer } from "node:http";
import { loadEnvConfig } from "@next/env";
import next from "next";
import { attachRealtimeServer } from "./src/server/realtime";
import { ensureDatabase } from "./src/server/db";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);
const hostname = process.env.WEBHUG_HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);

async function main() {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();
  await ensureDatabase();

  const httpServer = createServer((request, response) => handle(request, response));
  const io = attachRealtimeServer(httpServer);
  httpServer.listen(port, hostname, () => {
    console.log(`[Web-HUG] http://${hostname}:${port} 에서 실행 중입니다.`);
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("[Web-HUG] 서버를 종료합니다.");
    io.close();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("[Web-HUG] 서버 시작 실패", error);
  process.exit(1);
});
