import { NextResponse } from "next/server";
import type { Role } from "@/domain/types";
import { createLoginSession, requestIsSameOrigin, SESSION_COOKIE, toProfile } from "@/server/auth";
import { getDb } from "@/server/db";
import { verifyPassword } from "@/server/password";

interface LoginRow {
  id: string;
  username: string;
  password_hash: string;
  display_name: string;
  role: Role;
  detailed_roles: string;
  active: number;
}

const attempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(request: Request) {
  const key = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= 10;
}

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청 출처입니다." }, { status: 403 });
  if (!checkRateLimit(request)) return NextResponse.json({ error: "로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요." }, { status: 429 });
  const input = await request.json().catch(() => ({})) as { username?: string; password?: string };
  const username = input.username?.trim();
  const password = input.password || "";
  if (!username || !password) return NextResponse.json({ error: "아이디와 비밀번호를 입력하세요." }, { status: 400 });
  const row = getDb().prepare("select * from users where username = ?").get(username) as LoginRow | undefined;
  if (!row || row.active !== 1 || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json({ error: "아이디 또는 비밀번호를 확인하세요." }, { status: 401 });
  }
  const { token, expiresAt } = createLoginSession(row.id);
  const response = NextResponse.json({ profile: toProfile(row) });
  const forwardedProto = request.headers.get("x-forwarded-proto");
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: forwardedProto === "https" || new URL(request.url).protocol === "https:",
    path: "/",
    expires: expiresAt
  });
  return response;
}
