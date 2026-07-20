import type { UserProfile } from "@/domain/auth";
import { applySessionCommand, type SessionCommand, type SessionEvent } from "@/domain/sessionCommands";
import { buildTrainingRecord, type TrainingRecord } from "@/domain/trainingRecord";
import type { ActiveTrainingSessionSummary, Role, TrainingSession } from "@/domain/types";
import { dbAll, dbGet, dbRun, dbTransaction, type DbExecutor } from "./db";
import { newId, toProfile } from "./auth";

interface SessionRow {
  id: string;
  code: string;
  state_json: string;
  revision: number;
  completed_at: string | null;
}

interface ActiveSessionRow {
  code: string;
  team_name: string;
  state_json: string;
  revision: number;
  started_at: string;
  updated_at: string;
  instructor_name: string;
  member_count: number;
  trainee_count: number;
}

interface ParticipantRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  detailed_roles: string;
  active: number;
}

interface CommandRow {
  revision: number;
  command_json: string;
  actor: string;
}

export class TrainingError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function normalizeTrainingCode(code: string) {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,30}$/.test(normalized)) throw new TrainingError("공유 코드는 영문·숫자·하이픈 4~30자로 입력하세요.");
  return normalized;
}

async function sessionRow(code: string, executor?: DbExecutor) {
  const sql = "select id, code, state_json, revision, completed_at from training_sessions where code = ?";
  return executor ? executor.get<SessionRow>(sql, code) : dbGet<SessionRow>(sql, code);
}

async function isMember(sessionId: string, userId: string, executor?: DbExecutor) {
  const sql = "select 1 as found from training_members where session_id = ? and user_id = ?";
  return Boolean(executor ? await executor.get(sql, sessionId, userId) : await dbGet(sql, sessionId, userId));
}

async function addMember(sessionId: string, userId: string, executor?: DbExecutor) {
  const sql = "insert or ignore into training_members (session_id, user_id, joined_at) values (?, ?, ?)";
  const args = [sessionId, userId, new Date().toISOString()] as const;
  if (executor) await executor.run(sql, ...args);
  else await dbRun(sql, ...args);
}

export async function createTrainingSession(profile: UserProfile, session: TrainingSession) {
  if (profile.role === "trainee") throw new TrainingError("강사 또는 관리자만 새 훈련을 생성할 수 있습니다.", 403);
  const code = normalizeTrainingCode(session.settings.sharedCode || "");
  const serialized = JSON.stringify(session);
  if (serialized.length > 5_000_000) throw new TrainingError("훈련 세션 데이터가 허용 크기를 초과했습니다.");
  const id = newId("training");
  const now = new Date().toISOString();
  try {
    await dbTransaction(async (db) => {
      await db.run(`insert into training_sessions
        (id, code, team_name, state_json, revision, created_by, started_at, completed_at, created_at, updated_at)
        values (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      id, code, session.settings.teamName, serialized, profile.id, session.settings.startedAt, session.completedAt ?? null, now, now);
      await addMember(id, profile.id, db);
    });
  } catch (error) {
    if (error instanceof Error && /unique/i.test(error.message)) throw new TrainingError("이미 사용 중인 공유 코드입니다.", 409);
    throw error;
  }
  return { code, revision: 0, session };
}

export async function listActiveTrainingSessions(profile: UserProfile): Promise<ActiveTrainingSessionSummary[]> {
  if (profile.role === "trainee") throw new TrainingError("진행 중 훈련 현황은 강사와 관리자만 열람할 수 있습니다.", 403);
  const rows = await dbAll<ActiveSessionRow>(`
    select
      sessions.code,
      sessions.team_name,
      sessions.state_json,
      sessions.revision,
      sessions.started_at,
      sessions.updated_at,
      creators.display_name as instructor_name,
      (select count(*) from training_members members where members.session_id = sessions.id) as member_count,
      (select count(*)
        from training_members members
        join users on users.id = members.user_id
        where members.session_id = sessions.id and users.role = 'trainee') as trainee_count
    from training_sessions sessions
    join users creators on creators.id = sessions.created_by
    where sessions.completed_at is null
    order by sessions.updated_at desc
  `);

  return rows.map((row) => {
    const session = JSON.parse(row.state_json) as TrainingSession;
    const handledEvents = session.complaints.filter((complaint) => complaint.status === "완료" || complaint.status === "보류").length;
    return {
      code: row.code,
      teamName: row.team_name,
      mode: session.settings.mode,
      instructorName: row.instructor_name,
      startedAt: row.started_at,
      updatedAt: row.updated_at,
      revision: row.revision,
      memberCount: row.member_count,
      traineeCount: row.trainee_count,
      revealedCards: session.revealedDeckNos.length,
      totalCards: session.deck.length,
      registeredEvacuees: session.registrations.length,
      handledEvents,
      totalEvents: session.events.length,
    };
  });
}

export async function joinTrainingSession(profile: UserProfile, rawCode: string) {
  const code = normalizeTrainingCode(rawCode);
  return dbTransaction(async (db) => {
    const row = await sessionRow(code, db);
    if (!row) throw new TrainingError("해당 공유 코드의 훈련 세션을 찾을 수 없습니다.", 404);
    if (row.completed_at) throw new TrainingError("이미 종료된 훈련입니다. 훈련 기록에서 확인하세요.", 409);
    await addMember(row.id, profile.id, db);
    return { code: row.code, revision: row.revision, session: JSON.parse(row.state_json) as TrainingSession };
  });
}

export async function readTrainingSession(profile: UserProfile, rawCode: string) {
  const code = normalizeTrainingCode(rawCode);
  const row = await sessionRow(code);
  if (!row) throw new TrainingError("해당 공유 코드의 훈련 세션을 찾을 수 없습니다.", 404);
  if (!await isMember(row.id, profile.id) && profile.role !== "admin") throw new TrainingError("이 훈련 세션에 참여하고 있지 않습니다.", 403);
  return { code: row.code, revision: row.revision, session: JSON.parse(row.state_json) as TrainingSession };
}

export async function pollTrainingSession(profile: UserProfile, rawCode: string, sinceRevision: number) {
  const code = normalizeTrainingCode(rawCode);
  const row = await sessionRow(code);
  if (!row) throw new TrainingError("해당 공유 코드의 훈련 세션을 찾을 수 없습니다.", 404);
  if (!await isMember(row.id, profile.id) && profile.role !== "admin") throw new TrainingError("이 훈련 세션에 참여하고 있지 않습니다.", 403);

  const commandRows = await dbAll<CommandRow>(`
    select commands.revision, commands.command_json, users.display_name as actor
    from session_commands commands
    join users on users.id = commands.actor_id
    where commands.session_id = ? and commands.revision > ?
    order by commands.revision
    limit 200
  `, row.id, Math.max(0, sinceRevision));
  const participantRows = await dbAll<ParticipantRow>(`
    select users.id, users.username, users.display_name, users.role, users.detailed_roles, users.active
    from training_members members
    join users on users.id = members.user_id
    where members.session_id = ? and users.active = 1
    order by members.joined_at
  `, row.id);
  const events: SessionEvent[] = commandRows.map((commandRow) => ({
    code: row.code,
    revision: commandRow.revision,
    actor: commandRow.actor,
    command: JSON.parse(commandRow.command_json) as SessionCommand,
  }));
  const latestEventRevision = events.at(-1)?.revision ?? Math.max(0, sinceRevision);
  return {
    code: row.code,
    revision: latestEventRevision,
    currentRevision: row.revision,
    hasMore: latestEventRevision < row.revision,
    events,
    participants: participantRows.map(toProfile),
  };
}

function hasPlacementRole(profile: UserProfile) {
  return profile.role !== "trainee" || profile.detailedRoles.some((role) => role.startsWith("세대"));
}

function hasEventRole(profile: UserProfile) {
  return profile.role !== "trainee" || profile.detailedRoles.some((role) => role.startsWith("이벤트"));
}

function authorizeCommand(profile: UserProfile, command: SessionCommand) {
  const instructorOnly: SessionCommand["type"][] = ["DRAW_CARD", "SET_INSTRUCTOR_MEMO", "SET_REFLECTION", "FINISH_TRAINING"];
  if (instructorOnly.includes(command.type) && profile.role === "trainee") throw new TrainingError("강사 또는 관리자 권한이 필요한 작업입니다.", 403);
  const placementCommands: SessionCommand["type"][] = ["ADD_REGISTRATION", "UPDATE_REGISTRATION", "DELETE_REGISTRATION", "UPSERT_PLACEMENT", "REMOVE_PLACEMENT"];
  if (placementCommands.includes(command.type) && !hasPlacementRole(profile)) throw new TrainingError("세대 공간배치 담당 권한이 필요한 작업입니다.", 403);
  const eventCommands: SessionCommand["type"][] = ["ADD_COMPLAINT", "UPDATE_COMPLAINT", "DELETE_COMPLAINT"];
  if (eventCommands.includes(command.type) && !hasEventRole(profile)) throw new TrainingError("이벤트 카드 처리 담당 권한이 필요한 작업입니다.", 403);
  const sharedMapCommands: SessionCommand["type"][] = ["ADD_RESOURCE", "MOVE_RESOURCE", "ADD_GYM_ZONE", "DELETE_GYM_ZONE", "MOVE_GYM_ITEM", "REMOVE_RESOURCE"];
  if (sharedMapCommands.includes(command.type) && !hasPlacementRole(profile) && !hasEventRole(profile)) throw new TrainingError("지도 배치 역할이 지정되지 않았습니다.", 403);
}

async function saveTrainingRecord(db: DbExecutor, sessionId: string, record: TrainingRecord) {
  await db.run(`insert or ignore into training_records
    (id, session_id, team_code, team_name, instructor_name, mode, started_at, completed_at, score_json, stats_json, session_json, created_at)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  record.id, sessionId, record.teamCode ?? null, record.teamName, record.instructorName, record.mode, record.startedAt,
  record.completedAt, JSON.stringify(record.score), JSON.stringify(record.stats), JSON.stringify(record.session), new Date().toISOString());
}

export async function applyTrainingCommand(profile: UserProfile, rawCode: string, command: SessionCommand) {
  const code = normalizeTrainingCode(rawCode);
  const commandJson = JSON.stringify(command);
  if (commandJson.length > 200_000) throw new TrainingError("훈련 변경 요청이 허용 크기를 초과했습니다.");
  authorizeCommand(profile, command);
  return dbTransaction(async (db) => {
    const row = await sessionRow(code, db);
    if (!row) throw new TrainingError("훈련 세션을 찾을 수 없습니다.", 404);
    if (!await isMember(row.id, profile.id, db) && profile.role !== "admin") throw new TrainingError("이 훈련 세션에 참여하고 있지 않습니다.", 403);
    const duplicate = await db.get<{ revision: number }>("select revision from session_commands where command_id = ?", command.id);
    if (duplicate) return { code: row.code, revision: duplicate.revision, duplicate: true };
    if (row.completed_at && command.type !== "FINISH_TRAINING") throw new TrainingError("이미 종료된 훈련은 수정할 수 없습니다.", 409);
    const current = JSON.parse(row.state_json) as TrainingSession;
    const next = applySessionCommand(current, command, profile.displayName);
    const revision = row.revision + 1;
    const now = new Date().toISOString();
    await db.run("update training_sessions set state_json = ?, team_name = ?, revision = ?, completed_at = ?, updated_at = ? where id = ?",
      JSON.stringify(next), next.settings.teamName, revision, next.completedAt ?? null, now, row.id);
    await db.run("insert into session_commands (command_id, session_id, revision, actor_id, command_json, created_at) values (?, ?, ?, ?, ?, ?)",
      command.id, row.id, revision, profile.id, commandJson, now);
    if (command.type === "FINISH_TRAINING" && next.completedAt) {
      await saveTrainingRecord(db, row.id, buildTrainingRecord(`record-${row.id}`, next, profile.displayName));
    }
    return { code: row.code, revision, duplicate: false };
  });
}

interface TrainingRecordRow {
  id: string;
  team_code: string | null;
  team_name: string;
  instructor_name: string;
  mode: string;
  started_at: string;
  completed_at: string;
  score_json: string;
  stats_json: string;
  session_json: string;
}

function recordFromRow(row: TrainingRecordRow): TrainingRecord {
  return {
    id: row.id,
    teamCode: row.team_code ?? undefined,
    teamName: row.team_name,
    instructorName: row.instructor_name,
    mode: row.mode,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    score: JSON.parse(row.score_json) as TrainingRecord["score"],
    stats: JSON.parse(row.stats_json) as TrainingRecord["stats"],
    session: JSON.parse(row.session_json) as TrainingSession,
  };
}

export async function listTrainingRecords(profile: UserProfile) {
  if (profile.role === "trainee") throw new TrainingError("훈련 기록은 강사와 관리자만 열람할 수 있습니다.", 403);
  const rows = await dbAll<TrainingRecordRow>("select * from training_records order by completed_at desc limit 100");
  return rows.map(recordFromRow);
}

export async function deleteTrainingRecord(profile: UserProfile, id: string) {
  if (profile.role !== "admin") throw new TrainingError("관리자만 훈련 기록을 삭제할 수 있습니다.", 403);
  await dbRun("delete from training_records where id = ?", id);
}
