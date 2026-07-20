import type { TrainingSession } from "@/domain/types";

const SESSION_KEY = "web-hug-session";
const WBLT_KEY = "web-hug-wblt";

export function saveSession(session: TrainingSession) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadSession(): TrainingSession | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as TrainingSession;
  } catch {
    return undefined;
  }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}

export function saveWbltResult(result: unknown) {
  if (typeof window === "undefined") return;
  const rows = JSON.parse(localStorage.getItem(WBLT_KEY) ?? "[]") as unknown[];
  rows.push(result);
  localStorage.setItem(WBLT_KEY, JSON.stringify(rows));
}

export function loadWbltResults(): unknown[] {
  if (typeof window === "undefined") return [];
  return JSON.parse(localStorage.getItem(WBLT_KEY) ?? "[]") as unknown[];
}
