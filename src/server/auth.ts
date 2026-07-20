import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { UserProfile } from "@/domain/auth";
import type { DetailedRole, Role } from "@/domain/types";
import { dbGet, dbRun } from "./db";

export const SESSION_COOKIE = "webhug_session";
const SESSION_HOURS = Number(process.env.WEBHUG_SESSION_HOURS || 12);

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  detailed_roles: string;
  active: number;
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function parseCookies(header: string | null | undefined) {
  const cookies: Record<string, string> = {};
  for (const part of (header || "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

export function toProfile(row: UserRow): UserProfile {
  let detailedRoles: DetailedRole[] = [];
  try { detailedRoles = JSON.parse(row.detailed_roles) as DetailedRole[]; } catch { /* invalid legacy data */ }
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    detailedRoles,
    active: row.active === 1
  };
}

export async function createLoginSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_HOURS * 60 * 60 * 1000);
  await dbRun("insert into login_sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)",
    tokenHash(token), userId, expiresAt.toISOString(), now.toISOString());
  return { token, expiresAt };
}

export async function revokeLoginSession(token?: string) {
  if (token) await dbRun("delete from login_sessions where token_hash = ?", tokenHash(token));
}

export async function profileFromToken(token?: string): Promise<UserProfile | undefined> {
  if (!token) return undefined;
  const row = await dbGet<UserRow>(`
    select u.id, u.username, u.display_name, u.role, u.detailed_roles, u.active
    from login_sessions s join users u on u.id = s.user_id
    where s.token_hash = ? and s.expires_at > ? and u.active = 1
  `, tokenHash(token), new Date().toISOString());
  return row ? toProfile(row) : undefined;
}

export async function profileFromCookieHeader(cookieHeader?: string | null) {
  return profileFromToken(parseCookies(cookieHeader)[SESSION_COOKIE]);
}

export async function getRequestProfile(request: Request) {
  return profileFromCookieHeader(request.headers.get("cookie"));
}

export function requestIsSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

export function newId(prefix: string) {
  return `${prefix}-${randomUUID()}`;
}
