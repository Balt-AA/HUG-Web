import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return undefined;
  return { auth: createClient(url, anon), admin: createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } }) };
}

async function requireAdmin(request: NextRequest) {
  const pair = clients();
  if (!pair) return { error: NextResponse.json({ error: "Supabase 관리자 환경변수가 설정되지 않았습니다." }, { status: 503 }) };
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { error: NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 }) };
  const { data } = await pair.auth.auth.getUser(token);
  if (!data.user) return { error: NextResponse.json({ error: "유효하지 않은 로그인입니다." }, { status: 401 }) };
  const { data: profile } = await pair.admin.from("profiles").select("role, active").eq("id", data.user.id).single();
  if (profile?.role !== "admin" || profile.active === false) return { error: NextResponse.json({ error: "활성 관리자 권한이 필요합니다." }, { status: 403 }) };
  return { admin: pair.admin, requesterId: data.user.id };
}

function validUsername(value: unknown) {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{3,40}$/.test(value);
}

export async function GET(request: NextRequest) {
  const guard = await requireAdmin(request);
  if (guard.error) return guard.error;
  const { data, error } = await guard.admin!.from("profiles").select("*").order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json((data ?? []).map((row) => ({ id: row.id, username: row.username, displayName: row.display_name, role: row.role, detailedRoles: row.detailed_roles ?? [], active: row.active })));
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin(request);
  if (guard.error) return guard.error;
  const input = await request.json();
  if (!validUsername(input.username) || !input.password || !input.displayName) return NextResponse.json({ error: "아이디(영문·숫자 3~40자), 비밀번호, 표시 이름이 필요합니다." }, { status: 400 });
  const email = `${String(input.username).toLowerCase()}@webhug.local`;
  const { data, error } = await guard.admin!.auth.admin.createUser({ email, password: input.password, email_confirm: true });
  if (error || !data.user) return NextResponse.json({ error: error?.message ?? "계정 생성 실패" }, { status: 400 });
  const { error: profileError } = await guard.admin!.from("profiles").upsert({ id: data.user.id, username: input.username, display_name: input.displayName, role: input.role, detailed_roles: input.detailedRoles ?? [], active: input.active !== false });
  if (profileError) {
    await guard.admin!.auth.admin.deleteUser(data.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }
  return NextResponse.json({ id: data.user.id });
}

export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin(request);
  if (guard.error) return guard.error;
  const input = await request.json();
  if (!input.id) return NextResponse.json({ error: "계정 ID가 필요합니다." }, { status: 400 });
  if (!validUsername(input.username)) return NextResponse.json({ error: "아이디는 영문·숫자와 ._-만 사용해 3~40자로 입력하세요." }, { status: 400 });
  if (input.id === guard.requesterId && (input.role !== "admin" || input.active === false)) {
    return NextResponse.json({ error: "현재 관리자 계정의 권한을 낮추거나 비활성화할 수 없습니다." }, { status: 400 });
  }
  const authAttributes = { email: `${String(input.username).toLowerCase()}@webhug.local`, email_confirm: true, ...(input.password ? { password: input.password } : {}) };
  {
    const { error } = await guard.admin!.auth.admin.updateUserById(input.id, authAttributes);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const { error } = await guard.admin!.from("profiles").update({ username: input.username, display_name: input.displayName, role: input.role, detailed_roles: input.detailedRoles ?? [], active: input.active !== false }).eq("id", input.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAdmin(request);
  if (guard.error) return guard.error;
  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "계정 ID가 필요합니다." }, { status: 400 });
  if (id === guard.requesterId) return NextResponse.json({ error: "현재 로그인한 관리자 계정은 삭제할 수 없습니다." }, { status: 400 });
  const { error } = await guard.admin!.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
