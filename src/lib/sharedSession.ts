import { io, type Socket } from "socket.io-client";
import type { UserProfile } from "@/domain/auth";
import type { SessionCommand, SessionEvent } from "@/domain/sessionCommands";
import type { ActiveTrainingSessionSummary, TrainingSession } from "@/domain/types";

type ConnectionStatus = "connecting" | "connected" | "error";

interface CommandAck {
  ok: boolean;
  revision?: number;
  error?: string;
}

interface SharedSessionCallbacks {
  onEvent: (event: SessionEvent) => void;
  onPresence: (participants: UserProfile[]) => void;
  onStatus: (status: ConnectionStatus) => void;
  onError?: (message: string) => void;
}

let socket: Socket | undefined;
const revisions = new Map<string, number>();
export const usesPollingSync = process.env.NEXT_PUBLIC_WEBHUG_SYNC_MODE === "polling";

function getSocket() {
  if (!socket) {
    socket = io({
      path: "/socket.io",
      autoConnect: false,
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true
    });
  }
  return socket;
}

async function responseBody<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "서버 요청을 처리하지 못했습니다.");
  return body;
}

export async function createSharedSession(session: TrainingSession): Promise<TrainingSession> {
  const response = await fetch("/api/training", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session })
  });
  const body = await responseBody<{ code: string; revision: number; session: TrainingSession }>(response);
  revisions.set(body.code, body.revision);
  return body.session;
}

export async function fetchActiveTrainingSessions(): Promise<ActiveTrainingSessionSummary[]> {
  const response = await fetch("/api/training", { cache: "no-store" });
  return (await responseBody<{ sessions: ActiveTrainingSessionSummary[] }>(response)).sessions;
}

export async function fetchSharedSession(code: string): Promise<TrainingSession | undefined> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  const response = await fetch(`/api/training/${encodeURIComponent(normalized)}`, { cache: "no-store" });
  if (response.status === 404) return undefined;
  const body = await responseBody<{ code: string; revision: number; session: TrainingSession }>(response);
  revisions.set(body.code, body.revision);
  return body.session;
}

function connectSocket(): Promise<Socket> {
  const current = getSocket();
  if (current.connected) return Promise.resolve(current);
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("실시간 서버 연결 시간이 초과되었습니다."));
    }, 8_000);
    const connected = () => {
      cleanup();
      resolve(current);
    };
    const failed = (error: Error) => {
      cleanup();
      reject(new Error(error.message || "실시간 서버에 연결하지 못했습니다."));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      current.off("connect", connected);
      current.off("connect_error", failed);
    };
    current.once("connect", connected);
    current.once("connect_error", failed);
    current.connect();
  });
}

function emitWithAck(current: Socket, event: string, payload: unknown): Promise<CommandAck> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("서버 응답 시간이 초과되었습니다.")), 8_000);
    current.emit(event, payload, (ack: CommandAck) => {
      window.clearTimeout(timer);
      if (!ack?.ok) reject(new Error(ack?.error || "서버가 요청을 거부했습니다."));
      else resolve(ack);
    });
  });
}

export async function sendSessionCommand(code: string, command: SessionCommand): Promise<number> {
  if (usesPollingSync) {
    const normalized = code.trim().toUpperCase();
    const response = await fetch(`/api/training/${encodeURIComponent(normalized)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command })
    });
    return (await responseBody<{ revision: number }>(response)).revision;
  }
  const current = await connectSocket();
  const ack = await emitWithAck(current, "session:command", { code: code.trim().toUpperCase(), command });
  return ack.revision ?? 0;
}

export function subscribeSharedSession(code: string, callbacks: SharedSessionCallbacks) {
  const normalized = code.trim().toUpperCase();
  if (usesPollingSync) {
    let stopped = false;
    let timer: number | undefined;
    let connected = false;

    const schedule = (delay: number) => {
      if (!stopped) timer = window.setTimeout(() => void poll(), delay);
    };
    const poll = async () => {
      if (stopped) return;
      if (!connected) callbacks.onStatus("connecting");
      try {
        const since = revisions.get(normalized) ?? 0;
        const response = await fetch(`/api/training/${encodeURIComponent(normalized)}?since=${since}`, { cache: "no-store" });
        const body = await responseBody<{
          revision: number;
          currentRevision: number;
          hasMore: boolean;
          events: SessionEvent[];
          participants: UserProfile[];
        }>(response);
        for (const event of body.events) callbacks.onEvent(event);
        revisions.set(normalized, body.revision);
        callbacks.onPresence(body.participants);
        connected = true;
        callbacks.onStatus("connected");
        schedule(body.hasMore ? 0 : 1_000);
      } catch (error) {
        connected = false;
        callbacks.onStatus("error");
        callbacks.onError?.(error instanceof Error ? error.message : "공유 세션을 동기화하지 못했습니다.");
        schedule(3_000);
      }
    };

    void poll();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }
  const current = getSocket();

  const join = async () => {
    callbacks.onStatus("connecting");
    try {
      await emitWithAck(current, "session:join", { code: normalized });
      callbacks.onStatus("connected");
    } catch (error) {
      callbacks.onStatus("error");
      callbacks.onError?.(error instanceof Error ? error.message : "공유 세션에 연결하지 못했습니다.");
    }
  };
  const onConnect = () => void join();
  const onDisconnect = () => callbacks.onStatus("connecting");
  const onConnectError = (error: Error) => {
    callbacks.onStatus("error");
    callbacks.onError?.(error.message);
  };
  const onEvent = (event: SessionEvent) => {
    if (event.code === normalized) callbacks.onEvent(event);
  };
  const onPresence = (message: { code: string; participants: UserProfile[] }) => {
    if (message.code === normalized) callbacks.onPresence(message.participants);
  };

  current.on("connect", onConnect);
  current.on("disconnect", onDisconnect);
  current.on("connect_error", onConnectError);
  current.on("session:event", onEvent);
  current.on("session:presence", onPresence);
  if (current.connected) void join();
  else current.connect();

  return () => {
    current.off("connect", onConnect);
    current.off("disconnect", onDisconnect);
    current.off("connect_error", onConnectError);
    current.off("session:event", onEvent);
    current.off("session:presence", onPresence);
  };
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = undefined;
  revisions.clear();
}
