import { NextResponse } from "next/server";
import type { Role } from "@/domain/types";
import { getRequestProfile, requestIsSameOrigin } from "./auth";

export class HttpError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export async function requireProfile(request: Request, roles?: Role[]) {
  const profile = await getRequestProfile(request);
  if (!profile) throw new HttpError("로그인이 필요합니다.", 401);
  if (roles && !roles.includes(profile.role)) throw new HttpError("이 작업을 수행할 권한이 없습니다.", 403);
  return profile;
}

export function requireSameOrigin(request: Request) {
  if (!requestIsSameOrigin(request)) throw new HttpError("허용되지 않은 요청 출처입니다.", 403);
}

export function errorResponse(error: unknown) {
  const status = error && typeof error === "object" && "status" in error && typeof error.status === "number" ? error.status : 500;
  const message = status >= 500 ? "서버에서 요청을 처리하지 못했습니다." : error instanceof Error ? error.message : "요청을 처리하지 못했습니다.";
  if (status >= 500) console.error(error);
  return NextResponse.json({ error: message }, { status });
}
