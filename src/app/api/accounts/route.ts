import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import type { AccountInput, UserProfile } from "@/domain/auth";
import { detailedRoleOptions } from "@/domain/auth";
import type { Role } from "@/domain/types";
import { getDb } from "@/server/db";
import { errorResponse, HttpError, requireProfile, requireSameOrigin } from "@/server/http";
import { hashPassword } from "@/server/password";

interface AccountRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  detailed_roles: string;
  active: number;
}

function fromRow(row: AccountRow): UserProfile {
  return { id: row.id, username: row.username, displayName: row.display_name, role: row.role, detailedRoles: JSON.parse(row.detailed_roles), active: row.active === 1 };
}

function validate(input: AccountInput, editing: boolean) {
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(input.username || "")) throw new HttpError("아이디는 영문·숫자와 ._-만 사용해 3~40자로 입력하세요.");
  if (!input.displayName?.trim()) throw new HttpError("표시 이름을 입력하세요.");
  if (!(["trainee", "instructor", "admin"] as Role[]).includes(input.role)) throw new HttpError("올바른 권한을 선택하세요.");
  if (!editing && !input.password) throw new HttpError("새 계정에는 비밀번호가 필요합니다.");
  if (input.password && (input.password.length < 8 || input.password.length > 256)) throw new HttpError("비밀번호는 8자 이상 256자 이하로 입력하세요.");
  if (input.detailedRoles.some((role) => !detailedRoleOptions.includes(role))) throw new HttpError("올바르지 않은 세부 역할이 포함되어 있습니다.");
}

export async function GET(request: Request) {
  try {
    requireProfile(request, ["admin"]);
    const rows = getDb().prepare("select id, username, display_name, role, detailed_roles, active from users order by created_at").all() as AccountRow[];
    return NextResponse.json(rows.map(fromRow));
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    requireProfile(request, ["admin"]);
    const input = await request.json() as AccountInput;
    validate(input, false);
    const now = new Date().toISOString();
    getDb().prepare(`insert into users (id, username, password_hash, display_name, role, detailed_roles, active, created_at, updated_at)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(randomUUID(), input.username.trim(), hashPassword(input.password!), input.displayName.trim(), input.role,
        JSON.stringify(input.role === "trainee" ? input.detailedRoles : []), input.active === false ? 0 : 1, now, now);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && /unique/i.test(error.message)) return errorResponse(new HttpError("이미 사용 중인 아이디입니다.", 409));
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    requireSameOrigin(request);
    const requester = requireProfile(request, ["admin"]);
    const input = await request.json() as AccountInput;
    if (!input.id) throw new HttpError("계정 ID가 필요합니다.");
    validate(input, true);
    if (input.id === requester.id && (input.role !== "admin" || input.active === false)) throw new HttpError("현재 관리자 계정의 권한을 낮추거나 비활성화할 수 없습니다.");
    const existing = getDb().prepare("select id from users where id = ?").get(input.id);
    if (!existing) throw new HttpError("계정을 찾을 수 없습니다.", 404);
    const fields = [input.username.trim(), input.displayName.trim(), input.role, JSON.stringify(input.role === "trainee" ? input.detailedRoles : []), input.active === false ? 0 : 1, new Date().toISOString()];
    if (input.password) {
      getDb().prepare("update users set username = ?, display_name = ?, role = ?, detailed_roles = ?, active = ?, updated_at = ?, password_hash = ? where id = ?")
        .run(...fields, hashPassword(input.password), input.id);
    } else {
      getDb().prepare("update users set username = ?, display_name = ?, role = ?, detailed_roles = ?, active = ?, updated_at = ? where id = ?")
        .run(...fields, input.id);
    }
    if (input.active === false) getDb().prepare("delete from login_sessions where user_id = ?").run(input.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && /unique/i.test(error.message)) return errorResponse(new HttpError("이미 사용 중인 아이디입니다.", 409));
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    requireSameOrigin(request);
    const requester = requireProfile(request, ["admin"]);
    const input = await request.json() as { id?: string };
    if (!input.id) throw new HttpError("계정 ID가 필요합니다.");
    if (input.id === requester.id) throw new HttpError("현재 로그인한 관리자 계정은 삭제할 수 없습니다.");
    const db = getDb();
    const existing = db.prepare("select id from users where id = ?").get(input.id);
    if (!existing) throw new HttpError("계정을 찾을 수 없습니다.", 404);

    const hasAuditHistory = db.prepare(`
      select exists(
        select 1 from training_sessions where created_by = ?
        union all select 1 from session_commands where actor_id = ?
        union all select 1 from media_files where updated_by = ?
        union all select 1 from wblt_results where user_id = ?
      ) as found
    `).get(input.id, input.id, input.id, input.id) as { found: number };

    const transaction = db.transaction(() => {
      db.prepare("delete from login_sessions where user_id = ?").run(input.id);
      if (hasAuditHistory.found === 1) {
        db.prepare("update users set active = 0, updated_at = ? where id = ?")
          .run(new Date().toISOString(), input.id);
      } else {
        db.prepare("delete from users where id = ?").run(input.id);
      }
    });
    transaction();
    return NextResponse.json({ ok: true, deactivated: hasAuditHistory.found === 1 });
  } catch (error) { return errorResponse(error); }
}
