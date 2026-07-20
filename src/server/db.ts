import type { Client, InValue, Transaction } from "@libsql/client";
import { createClient } from "@libsql/client/web";
import Database from "better-sqlite3";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { generatePassword, hashPassword } from "./password";

declare global {
  var __webHugDatabase: Database.Database | undefined;
  var __webHugRemoteClient: Client | undefined;
  var __webHugRemoteReady: Promise<void> | undefined;
}

export type DbValue = string | number | bigint | boolean | null | Uint8Array;

export interface DbRunResult {
  changes: number;
  lastInsertRowid?: bigint;
}

export interface DbExecutor {
  get<T>(sql: string, ...args: DbValue[]): Promise<T | undefined>;
  all<T>(sql: string, ...args: DbValue[]): Promise<T[]>;
  run(sql: string, ...args: DbValue[]): Promise<DbRunResult>;
}

const schemaStatements = [
  `create table if not exists users (
    id text primary key,
    username text not null collate nocase unique,
    password_hash text not null,
    display_name text not null,
    role text not null check (role in ('trainee', 'instructor', 'admin')),
    detailed_roles text not null default '[]',
    active integer not null default 1,
    created_at text not null,
    updated_at text not null
  )`,
  `create table if not exists login_sessions (
    token_hash text primary key,
    user_id text not null references users(id) on delete cascade,
    expires_at text not null,
    created_at text not null
  )`,
  "create index if not exists login_sessions_user_id on login_sessions(user_id)",
  "create index if not exists login_sessions_expires_at on login_sessions(expires_at)",
  `create table if not exists training_sessions (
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
  )`,
  `create table if not exists training_members (
    session_id text not null references training_sessions(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    joined_at text not null,
    primary key (session_id, user_id)
  )`,
  "create index if not exists training_members_user_id on training_members(user_id)",
  `create table if not exists session_commands (
    command_id text primary key,
    session_id text not null references training_sessions(id) on delete cascade,
    revision integer not null,
    actor_id text not null references users(id),
    command_json text not null,
    created_at text not null,
    unique (session_id, revision)
  )`,
  "create index if not exists session_commands_session_id on session_commands(session_id, revision)",
  `create table if not exists training_records (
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
  )`,
  "create index if not exists training_records_completed_at on training_records(completed_at desc)",
  `create table if not exists media_files (
    media_key text primary key,
    file_name text not null,
    mime_type text not null,
    size integer not null,
    storage_url text,
    updated_by text not null references users(id),
    updated_at text not null
  )`,
  `create table if not exists wblt_results (
    id text primary key,
    user_id text not null references users(id),
    team_name text not null,
    result_json text not null,
    created_at text not null
  )`,
];

class AsyncMutex {
  private tail = Promise.resolve();

  async run<T>(task: () => Promise<T>): Promise<T> {
    let release: () => void = () => undefined;
    const previous = this.tail;
    this.tail = new Promise<void>((resolveTail) => { release = resolveTail; });
    await previous;
    try {
      return await task();
    } finally {
      release();
    }
  }
}

const localMutex = new AsyncMutex();

export function getDataDir() {
  return resolve(process.env.WEBHUG_DATA_DIR || "data");
}

export function usingRemoteDatabase() {
  return Boolean(process.env.TURSO_DATABASE_URL);
}

function ensureBootstrapAdminLocal(db: Database.Database) {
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

function initializeLocal(db: Database.Database) {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");
  db.exec(schemaStatements.map((statement) => `${statement};`).join("\n"));

  const mediaColumns = db.prepare("pragma table_info(media_files)").all() as Array<{ name: string }>;
  if (!mediaColumns.some((column) => column.name === "storage_url")) {
    db.exec("alter table media_files add column storage_url text");
  }

  db.prepare("delete from login_sessions where expires_at <= ?").run(new Date().toISOString());
  ensureBootstrapAdminLocal(db);
}

export function getDb() {
  if (!globalThis.__webHugDatabase) {
    const databasePath = resolve(getDataDir(), "web-hug.db");
    mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
    chmodSync(dirname(databasePath), 0o700);
    globalThis.__webHugDatabase = new Database(databasePath);
    initializeLocal(globalThis.__webHugDatabase);
    for (const path of [databasePath, `${databasePath}-wal`, `${databasePath}-shm`]) {
      if (existsSync(path)) chmodSync(path, 0o600);
    }
  }
  return globalThis.__webHugDatabase;
}

function localExecutor(db: Database.Database): DbExecutor {
  return {
    async get<T>(sql: string, ...args: DbValue[]) {
      return db.prepare(sql).get(...args) as T | undefined;
    },
    async all<T>(sql: string, ...args: DbValue[]) {
      return db.prepare(sql).all(...args) as T[];
    },
    async run(sql: string, ...args: DbValue[]) {
      const result = db.prepare(sql).run(...args);
      return { changes: result.changes, lastInsertRowid: BigInt(result.lastInsertRowid) };
    },
  };
}

type RemoteQueryable = Pick<Client, "execute"> | Pick<Transaction, "execute">;

function remoteExecutor(client: RemoteQueryable): DbExecutor {
  const execute = (sql: string, args: DbValue[]) => client.execute({ sql, args: args as InValue[] });
  return {
    async get<T>(sql: string, ...args: DbValue[]) {
      const result = await execute(sql, args);
      return result.rows[0] as T | undefined;
    },
    async all<T>(sql: string, ...args: DbValue[]) {
      const result = await execute(sql, args);
      return result.rows as unknown as T[];
    },
    async run(sql: string, ...args: DbValue[]) {
      const result = await execute(sql, args);
      return { changes: result.rowsAffected, lastInsertRowid: result.lastInsertRowid };
    },
  };
}

function getRemoteClient() {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url || !authToken) throw new Error("TURSO_DATABASE_URL과 TURSO_AUTH_TOKEN을 모두 설정해야 합니다.");
  if (!globalThis.__webHugRemoteClient) {
    globalThis.__webHugRemoteClient = createClient({ url, authToken, intMode: "number" });
  }
  return globalThis.__webHugRemoteClient;
}

async function initializeRemote(client: Client) {
  await client.batch(schemaStatements, "write");
  const executor = remoteExecutor(client);

  // A database imported from an older local release keeps its original table shape.
  const mediaColumns = await executor.all<{ name: string }>("pragma table_info(media_files)");
  if (!mediaColumns.some((column) => column.name === "storage_url")) {
    await executor.run("alter table media_files add column storage_url text");
  }

  await executor.run("delete from login_sessions where expires_at <= ?", new Date().toISOString());

  const transaction = await client.transaction("write");
  try {
    const tx = remoteExecutor(transaction);
    const existing = await tx.get<{ count: number }>("select count(*) as count from users");
    if (!existing?.count) {
      const password = process.env.WEBHUG_BOOTSTRAP_ADMIN_PASSWORD?.trim();
      if (!password || password.length < 12) {
        throw new Error("Turso 최초 배포에는 12자 이상의 WEBHUG_BOOTSTRAP_ADMIN_PASSWORD가 필요합니다.");
      }
      const now = new Date().toISOString();
      await tx.run(`insert into users (id, username, password_hash, display_name, role, detailed_roles, active, created_at, updated_at)
        values (?, 'admin', ?, '시스템 관리자', 'admin', '[]', 1, ?, ?)`, randomUUID(), hashPassword(password), now, now);
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback().catch(() => undefined);
    throw error;
  }
}

export async function ensureDatabase() {
  if (!usingRemoteDatabase()) {
    getDb();
    return;
  }
  if (!globalThis.__webHugRemoteReady) {
    globalThis.__webHugRemoteReady = initializeRemote(getRemoteClient()).catch((error) => {
      globalThis.__webHugRemoteReady = undefined;
      throw error;
    });
  }
  await globalThis.__webHugRemoteReady;
}

export async function dbGet<T>(sql: string, ...args: DbValue[]) {
  await ensureDatabase();
  if (usingRemoteDatabase()) return remoteExecutor(getRemoteClient()).get<T>(sql, ...args);
  return localMutex.run(() => localExecutor(getDb()).get<T>(sql, ...args));
}

export async function dbAll<T>(sql: string, ...args: DbValue[]) {
  await ensureDatabase();
  if (usingRemoteDatabase()) return remoteExecutor(getRemoteClient()).all<T>(sql, ...args);
  return localMutex.run(() => localExecutor(getDb()).all<T>(sql, ...args));
}

export async function dbRun(sql: string, ...args: DbValue[]) {
  await ensureDatabase();
  if (usingRemoteDatabase()) return remoteExecutor(getRemoteClient()).run(sql, ...args);
  return localMutex.run(() => localExecutor(getDb()).run(sql, ...args));
}

export async function dbTransaction<T>(task: (executor: DbExecutor) => Promise<T>): Promise<T> {
  await ensureDatabase();
  if (usingRemoteDatabase()) {
    const transaction = await getRemoteClient().transaction("write");
    try {
      const result = await task(remoteExecutor(transaction));
      await transaction.commit();
      return result;
    } catch (error) {
      await transaction.rollback().catch(() => undefined);
      throw error;
    }
  }

  return localMutex.run(async () => {
    const database = getDb();
    database.exec("begin immediate");
    try {
      const result = await task(localExecutor(database));
      database.exec("commit");
      return result;
    } catch (error) {
      database.exec("rollback");
      throw error;
    }
  });
}
