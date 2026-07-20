import Database from "better-sqlite3";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { generatePassword, hashPassword } from "./password";

declare global {
  var __webHugDatabase: Database.Database | undefined;
}

export function getDataDir() {
  return resolve(process.env.WEBHUG_DATA_DIR || "data");
}

function initialize(db: Database.Database) {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");
  db.exec(`
    create table if not exists users (
      id text primary key,
      username text not null collate nocase unique,
      password_hash text not null,
      display_name text not null,
      role text not null check (role in ('trainee', 'instructor', 'admin')),
      detailed_roles text not null default '[]',
      active integer not null default 1,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists login_sessions (
      token_hash text primary key,
      user_id text not null references users(id) on delete cascade,
      expires_at text not null,
      created_at text not null
    );
    create index if not exists login_sessions_user_id on login_sessions(user_id);
    create index if not exists login_sessions_expires_at on login_sessions(expires_at);

    create table if not exists training_sessions (
      id text primary key,
      code text not null collate nocase unique,
      team_name text not null,
      state_json text not null,
      revision integer not null default 0,
      created_by text not null references users(id),
      started_at text not null,
      completed_at text,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists training_members (
      session_id text not null references training_sessions(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      joined_at text not null,
      primary key (session_id, user_id)
    );
    create index if not exists training_members_user_id on training_members(user_id);

    create table if not exists session_commands (
      command_id text primary key,
      session_id text not null references training_sessions(id) on delete cascade,
      revision integer not null,
      actor_id text not null references users(id),
      command_json text not null,
      created_at text not null,
      unique (session_id, revision)
    );
    create index if not exists session_commands_session_id on session_commands(session_id, revision);

    create table if not exists training_records (
      id text primary key,
      session_id text references training_sessions(id) on delete set null,
      team_code text,
      team_name text not null,
      instructor_name text not null,
      mode text not null,
      started_at text not null,
      completed_at text not null,
      score_json text not null,
      stats_json text not null,
      session_json text not null,
      created_at text not null
    );
    create index if not exists training_records_completed_at on training_records(completed_at desc);

    create table if not exists media_files (
      media_key text primary key,
      file_name text not null,
      mime_type text not null,
      size integer not null,
      updated_by text not null references users(id),
      updated_at text not null
    );

    create table if not exists wblt_results (
      id text primary key,
      user_id text not null references users(id),
      team_name text not null,
      result_json text not null,
      created_at text not null
    );
  `);
  db.prepare("delete from login_sessions where expires_at <= ?").run(new Date().toISOString());
  ensureBootstrapAdmin(db);
}

function ensureBootstrapAdmin(db: Database.Database) {
  const existing = db.prepare("select count(*) as count from users").get() as { count: number };
  if (existing.count > 0) return;
  const configured = process.env.WEBHUG_BOOTSTRAP_ADMIN_PASSWORD?.trim();
  const password = configured || generatePassword();
  const now = new Date().toISOString();
  db.prepare(`insert into users (id, username, password_hash, display_name, role, detailed_roles, active, created_at, updated_at)
    values (?, 'admin', ?, '시스템 관리자', 'admin', '[]', 1, ?, ?)`)
    .run(randomUUID(), hashPassword(password), now, now);
  if (!configured) {
    const credentialPath = resolve(getDataDir(), "bootstrap-admin.txt");
    writeFileSync(credentialPath, `Web-HUG 최초 관리자\n아이디: admin\n비밀번호: ${password}\n로그인 후 계정 관리에서 비밀번호를 변경하세요.\n`, { mode: 0o600 });
    console.log(`[Web-HUG] 최초 관리자 정보가 ${credentialPath}에 생성되었습니다.`);
  }
}

export function getDb() {
  if (!globalThis.__webHugDatabase) {
    const databasePath = resolve(getDataDir(), "web-hug.db");
    mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
    chmodSync(dirname(databasePath), 0o700);
    globalThis.__webHugDatabase = new Database(databasePath);
    initialize(globalThis.__webHugDatabase);
    for (const path of [databasePath, `${databasePath}-wal`, `${databasePath}-shm`]) {
      if (existsSync(path)) chmodSync(path, 0o600);
    }
  }
  return globalThis.__webHugDatabase;
}
