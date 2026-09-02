import assert from "node:assert/strict";
import test from "node:test";
import { applySessionCommand, type SessionCommand } from "./sessionCommands";
import type { TrainingSession } from "./types";

const at = "2026-07-20T00:00:00.000Z";

function baseSession(): TrainingSession {
  return {
    settings: {
      teamName: "동시편집 테스트",
      sharedCode: "HUG-TEST",
      actorName: "강사",
      role: "instructor",
      detailedRoles: [],
      mode: "기본",
      areaStandard: "initial",
      deckMode: "integrated",
      durationMinutes: 90,
      startedAt: at
    },
    deck: [],
    revealedDeckNos: [],
    registeredDeckNos: [],
    households: [{ householdNo: 1, memberDeckNos: [1, 2], householdHeadText: "1세대", memberCount: 2, specialNotes: "", registrationStatus: "unregistered" }],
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
    reflection: ""
  };
}

function command<T extends SessionCommand>(value: Omit<T, "at">): T {
  return { ...value, at } as T;
}

test("서로 다른 사용자의 등록과 이벤트 처리를 순서대로 모두 보존한다", () => {
  const addRegistration = command<Extract<SessionCommand, { type: "ADD_REGISTRATION" }>>({
    id: "command-registration",
    type: "ADD_REGISTRATION",
    payload: { registration: { id: "registration-1", deckNo: 1, householdNo: 1, personLabel: "교육생 A", contact: "", address: "", evacuationReason: "", assignee: "", specialNotes: "", createdAt: at } }
  });
  const addComplaint = command<Extract<SessionCommand, { type: "ADD_COMPLAINT" }>>({
    id: "command-complaint",
    type: "ADD_COMPLAINT",
    payload: { complaint: { id: "complaint-1", eventDeckNo: 8, receivedAt: at, content: "접수처 요청", assignee: "교육생 B", result: "", status: "접수", relatedResourceIds: [] } }
  });

  const afterRegistration = applySessionCommand(baseSession(), addRegistration, "교육생 A");
  const afterBoth = applySessionCommand(afterRegistration, addComplaint, "교육생 B");

  assert.equal(afterBoth.registrations.length, 1);
  assert.equal(afterBoth.complaints.length, 1);
  assert.equal(afterBoth.decisionLogs.length, 2);
});

test("등록 수정과 삭제 시 세대 등록 상태를 다시 계산한다", () => {
  const first = command<Extract<SessionCommand, { type: "ADD_REGISTRATION" }>>({ id: "add-1", type: "ADD_REGISTRATION", payload: { registration: { id: "r1", deckNo: 1, householdNo: 1, personLabel: "1", contact: "", address: "", evacuationReason: "", assignee: "", specialNotes: "", createdAt: at } } });
  const second = command<Extract<SessionCommand, { type: "ADD_REGISTRATION" }>>({ id: "add-2", type: "ADD_REGISTRATION", payload: { registration: { id: "r2", deckNo: 2, householdNo: 1, personLabel: "2", contact: "", address: "", evacuationReason: "", assignee: "", specialNotes: "", createdAt: at } } });
  const remove = command<Extract<SessionCommand, { type: "DELETE_REGISTRATION" }>>({ id: "remove-2", type: "DELETE_REGISTRATION", payload: { id: "r2" } });

  const registered = applySessionCommand(applySessionCommand(baseSession(), first, "A"), second, "B");
  assert.equal(registered.households[0].registrationStatus, "registered");
  const partial = applySessionCommand(registered, remove, "B");
  assert.equal(partial.households[0].registrationStatus, "partial");
  assert.deepEqual(partial.registeredDeckNos, [1]);
});

test("동일한 명령이 재전송되어도 항목과 로그가 중복되지 않는다", () => {
  const add = command<Extract<SessionCommand, { type: "ADD_RESOURCE" }>>({
    id: "resource-command",
    type: "ADD_RESOURCE",
    payload: { resource: { id: "resource-1", resourceType: "접수대", spaceId: "school-1f", createdAt: at } }
  });
  const once = applySessionCommand(baseSession(), add, "A");
  const twice = applySessionCommand(once, add, "A");
  assert.equal(twice.resources.length, 1);
  assert.equal(twice.decisionLogs.length, 1);
});

test("이벤트 안내로 배치한 자원은 해당 불편 대장 행에 한 번에 연결된다", () => {
  const session = baseSession();
  session.complaints = [{ id: "complaint-8", eventDeckNo: 8, receivedAt: at, content: "접수대 요청", result: "", status: "접수", relatedResourceIds: [] }];
  const add = command<Extract<SessionCommand, { type: "ADD_RESOURCE" }>>({
    id: "event-resource-command",
    type: "ADD_RESOURCE",
    payload: { resource: { id: "resource-event-8", resourceType: "접수대", sourceEventDeckNo: 8, spaceId: "gym-main", x: 10, y: 90, createdAt: at } }
  });
  const next = applySessionCommand(session, add, "A");
  assert.deepEqual(next.complaints[0].relatedResourceIds, ["resource-event-8"]);
  assert.equal(next.complaints[0].relatedSpaceId, "gym-main");
});

test("체육관 수용구역을 이동하면 연결된 세대 배치도 함께 이동한다", () => {
  const session = baseSession();
  session.customGymZones = [{ id: "zone-1", kind: "placement", label: "2명 배치구역", capacity: 2, areaM2: 5.2, x: 10, y: 20, w: 10, h: 10 }];
  session.placements = [{ id: "placement-1", targetType: "household", targetId: "1", spaceId: "gym-main", zoneId: "zone-1", x: 15, y: 25, createdAt: at }];
  const move = command<Extract<SessionCommand, { type: "MOVE_GYM_ITEM" }>>({ id: "move-zone", type: "MOVE_GYM_ITEM", payload: { kind: "zone", id: "zone-1", x: 20, y: 30 } });
  const next = applySessionCommand(session, move, "A");
  assert.equal(next.placements[0].x, 25);
  assert.equal(next.placements[0].y, 35);
});
