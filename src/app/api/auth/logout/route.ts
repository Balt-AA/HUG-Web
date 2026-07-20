import { NextResponse } from "next/server";
import { parseCookies, requestIsSameOrigin, revokeLoginSession, SESSION_COOKIE } from "@/server/auth";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청 출처입니다." }, { status: 403 });
  await revokeLoginSession(parseCookies(request.headers.get("cookie"))[SESSION_COOKIE]);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
