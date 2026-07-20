import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { UserProfile } from "@/domain/auth";
import type { SessionCommand } from "@/domain/sessionCommands";
import type { TrainingSession } from "@/domain/types";
import { dbGet, dbTransaction, ensureDatabase, getDb } from "./db";
import { applyTrainingCommand, createTrainingSession, readTrainingSession } from "./trainingRepository";

const dataDir = mkdtempSync(join(tmpdir(), "web-hug-db-test-"));
process.env.WEBHUG_DATA_DIR = dataDir;
process.env.WEBHUG_BOOTSTRAP_ADMIN_PASSWORD = "LocalTestPassword123";
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;

const admin: UserProfile = {
  id: "test-admin",
  username: "test-admin",
  displayName: "테스트 관리자",
  role: "admin",
  detailedRoles: [],
  active: true,
};

function emptySession(): TrainingSession {
  const startedAt = new Date().toISOString();
  return {
    settings: {
      teamName: "동시성 테스트",
      sharedCode: "TEST-CLOUD",
      actorName: admin.displayName,
      role: "admin",
      detailedRoles: [],
      mode: "기본",
      areaStandard: "initial",
      deckMode: "integrated",
      durationMinutes: 90,
      startedAt,
    },
    deck: [],
    revealedDeckNos: [],
    registeredDeckNos: [],
    households: [],
    evacueeCards: [],
    events: [],
    mapSpaces: [],
    placements: [],
    resources: [],
    registrations: [],
    customGymZones: [],
    complaints: [],
    decisionLogs: [],
    instructorMemo: "",
    reflection: "",
  };
}

after(() => {
  getDb().close();
  globalThis.__webHugDatabase = undefined;
  rmSync(dataDir, { recursive: true, force: true });
});

test("실패한 비동기 트랜잭션을 전부 롤백한다", async () => {
  await ensureDatabase();
  await assert.rejects(dbTransaction(async (db) => {
    await db.run(`insert into users (id, username, password_hash, display_name, role, detailed_roles, active, created_at, updated_at)
      values (?, ?, ?, ?, 'trainee', '[]', 1, ?, ?)`, "rollback-user", "rollback-user", "hash", "롤백", new Date().toISOString(), new Date().toISOString());
    throw new Error("rollback");
  }));
  assert.equal(await dbGet("select id from users where id = ?", "rollback-user"), undefined);
});

test("동시에 도착한 훈련 명령을 빠짐없이 순서대로 저장한다", async () => {
  const now = new Date().toISOString();
  await dbTransaction(async (db) => {
    await db.run(`insert into users (id, username, password_hash, display_name, role, detailed_roles, active, created_at, updated_at)
      values (?, ?, ?, ?, 'admin', '[]', 1, ?, ?)`, admin.id, admin.username, "hash", admin.displayName, now, now);
  });
  await createTrainingSession(admin, emptySession());

  const commands: SessionCommand[] = [1, 2].map((index) => ({
    id: `command-${index}`,
    at: now,
    type: "ADD_RESOURCE",
    payload: { resource: { id: `resource-${index}`, resourceType: "접수대", spaceId: "school-1f", createdAt: now } },
  }));
  await Promise.all(commands.map((command) => applyTrainingCommand(admin, "TEST-CLOUD", command)));

  const stored = await readTrainingSession(admin, "TEST-CLOUD");
  assert.equal(stored.revision, 2);
  assert.deepEqual(stored.session.resources.map((resource) => resource.id).sort(), ["resource-1", "resource-2"]);
});
