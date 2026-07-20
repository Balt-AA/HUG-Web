import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { UserProfile } from "@/domain/auth";
import { isSessionCommand, type SessionCommand, type SessionEvent } from "@/domain/sessionCommands";
import { profileFromCookieHeader } from "./auth";
import { applyTrainingCommand, joinTrainingSession } from "./trainingRepository";

interface Ack {
  (result: { ok: true; revision: number } | { ok: false; error: string }): void;
}

const roomName = (code: string) => `training:${code}`;

export function attachRealtimeServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    maxHttpBufferSize: 300_000,
    serveClient: false,
    transports: ["websocket", "polling"],
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      const host = String(request.headers["x-forwarded-host"] || request.headers.host || "");
      if (!origin) return callback(null, true);
      try { callback(null, new URL(origin).host === host); }
      catch { callback(null, false); }
    }
  });

  io.use(async (socket, next) => {
    try {
      const profile = await profileFromCookieHeader(socket.handshake.headers.cookie);
      if (!profile) return next(new Error("로그인이 필요합니다."));
      socket.data.profile = profile;
      socket.data.cookieHeader = socket.handshake.headers.cookie;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error("로그인 정보를 확인하지 못했습니다."));
    }
  });

  const broadcastPresence = async (code: string) => {
    const sockets = await io.in(roomName(code)).fetchSockets();
    const profiles = sockets.map((socket) => socket.data.profile as UserProfile).filter(Boolean);
    const unique = Array.from(new Map(profiles.map((profile) => [profile.id, profile])).values());
    io.to(roomName(code)).emit("session:presence", { code, participants: unique });
  };

  io.on("connection", (socket) => {
    socket.on("session:join", async (input: { code?: string }, ack?: Ack) => {
      try {
        const profile = await profileFromCookieHeader(socket.data.cookieHeader);
        if (!profile) throw new Error("로그인이 만료되었습니다.");
        const joined = await joinTrainingSession(profile, input.code || "");
        for (const room of socket.rooms) if (room.startsWith("training:")) socket.leave(room);
        socket.data.profile = profile;
        socket.data.sessionCode = joined.code;
        socket.join(roomName(joined.code));
        ack?.({ ok: true, revision: joined.revision });
        void broadcastPresence(joined.code);
      } catch (error) {
        ack?.({ ok: false, error: error instanceof Error ? error.message : "세션에 연결하지 못했습니다." });
      }
    });

    socket.on("session:command", async (input: { code?: string; command?: SessionCommand }, ack?: Ack) => {
      try {
        const profile = await profileFromCookieHeader(socket.data.cookieHeader);
        if (!profile) throw new Error("로그인이 만료되었습니다.");
        if (!isSessionCommand(input.command)) throw new Error("올바르지 않은 훈련 변경 요청입니다.");
        const result = await applyTrainingCommand(profile, input.code || "", input.command);
        if (!result.duplicate) {
          const event: SessionEvent = { code: result.code, revision: result.revision, actor: profile.displayName, command: input.command };
          io.to(roomName(result.code)).emit("session:event", event);
        }
        ack?.({ ok: true, revision: result.revision });
      } catch (error) {
        ack?.({ ok: false, error: error instanceof Error ? error.message : "훈련 변경을 저장하지 못했습니다." });
      }
    });

    socket.on("disconnect", () => {
      const code = socket.data.sessionCode as string | undefined;
      if (code) setTimeout(() => void broadcastPresence(code), 20);
    });
  });

  return io;
}
