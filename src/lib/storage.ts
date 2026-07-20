import type { TrainingSession } from "@/domain/types";

const SESSION_KEY = "web-hug-session";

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

export async function saveWbltResult(result: unknown) {
  const response = await fetch("/api/wblt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(result)
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error || "설문 결과를 서버에 저장하지 못했습니다.");
  }
}
