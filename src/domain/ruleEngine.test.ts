import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { validateSession } from "./ruleEngine";
import { scoreSession } from "./scoring";
import { createCapacityZone } from "./gym";
import type { TrainingSession } from "./types";

function baseSession(): TrainingSession {
  return {
    settings: {
      teamName: "테스트",
      actorName: "tester",
      role: "trainee",
      detailedRoles: [],
      mode: "기본",
      areaStandard: "initial",
      deckMode: "integrated",
      durationMinutes: 90,
      startedAt: new Date().toISOString()
    },
    deck: [],
    revealedDeckNos: [1, 2],
    registeredDeckNos: [],
    households: [{ householdNo: 1, memberDeckNos: [1, 2], householdHeadText: "홍길동", memberCount: 2, specialNotes: "", registrationStatus: "registered" }],
    evacueeCards: [
      { type: "evacuee", deckNo: 1, householdNo: 1, personLabel: "홍길동", age: 80, sex: "남", relationshipText: "세대주", householdText: "1세대", specialNotes: "고령", vulnerabilityTags: ["elderly"], residenceStatus: "destroyed", rawText: "" },
      { type: "evacuee", deckNo: 2, householdNo: 1, personLabel: "홍길순", age: 78, sex: "여", relationshipText: "배우자", householdText: "1세대", specialNotes: "기침과 고열", vulnerabilityTags: ["infection_risk"], residenceStatus: "destroyed", rawText: "" }
    ],
    events: [],
    mapSpaces: [
      { id: "room", label: "교실", floor: "3F", kind: "classroom", areaM2: 2.6, allowSleeping: true, x: 90, y: 90, w: 10, h: 10 },
      { id: "toilet", label: "화장실", floor: "1F", kind: "toilet", allowSleeping: false, isRestricted: true, x: 1, y: 1, w: 10, h: 10 },
      { id: "medical", label: "양호실", floor: "1F", kind: "medical", areaM2: 20, allowSleeping: true, x: 5, y: 5, w: 10, h: 10 }
    ],
    placements: [
      { id: "p1", targetType: "household", targetId: "1", spaceId: "room", createdAt: new Date().toISOString() }
    ],
    resources: [],
    registrations: [],
    customGymZones: [],
    complaints: [],
    decisionLogs: [],
    instructorMemo: "",
    reflection: ""
  };
}

test("수용면적 초과와 감염 분리 경고를 반환한다", () => {
  const warnings = validateSession(baseSession());
  assert.ok(warnings.some((warning) => warning.ruleId === "capacity"));
  assert.ok(warnings.some((warning) => warning.ruleId === "infection-separation"));
});

test("화장실 배치 금지 경고를 반환한다", () => {
  const session = baseSession();
  session.placements = [{ id: "p2", targetType: "person", targetId: "1", spaceId: "toilet", createdAt: new Date().toISOString() }];
  const warnings = validateSession(session);
  assert.ok(warnings.some((warning) => warning.ruleId === "restricted-space"));
});

test("공개되지 않은 이벤트는 대장 누락 경고를 만들지 않는다", () => {
  const session = baseSession();
  session.revealedDeckNos = [];
  session.placements = [];
  session.events = [
    {
      type: "event",
      sequence: 1,
      deckNo: 8,
      content: "접수처가 필요합니다.",
      category: "접수",
      expectedActions: ["접수처 지정"],
      relatedResources: ["접수대"],
      actionMode: "placement",
      rawText: "EVENT 1"
    }
  ];
  const warnings = validateSession(session);
  assert.equal(warnings.some((warning) => warning.ruleId === "event-ledger-missing"), false);
});

test("카드 공개 전 자동 평가는 0점에서 시작한다", () => {
  const session = baseSession();
  session.revealedDeckNos = [];
  session.placements = [];
  session.complaints = [];
  const score = scoreSession(session);
  assert.equal(score.total, 0);
});

test("공개 데모 seed는 25가구 104명과 이벤트 45개로 구성된다", () => {
  const evacuees = JSON.parse(readFileSync(new URL("../../public/seed/evacueeCards.json", import.meta.url), "utf8")) as Array<{ deckNo: number; residenceStatus: string }>;
  const households = JSON.parse(readFileSync(new URL("../../public/seed/households.json", import.meta.url), "utf8")) as unknown[];
  const events = JSON.parse(readFileSync(new URL("../../public/seed/events.json", import.meta.url), "utf8")) as Array<{ actionMode: string }>;
  assert.equal(evacuees.length, 104);
  assert.equal(households.length, 25);
  assert.equal(events.length, 45);
  assert.equal(Math.max(...evacuees.map((card) => card.deckNo)), 124);
  assert.equal(evacuees.filter((card) => card.residenceStatus === "temporary").length, 30);
  assert.equal(evacuees.filter((card) => card.residenceStatus !== "temporary").length, 74);
  assert.ok(events.every((event) => ["placement", "record_only"].includes(event.actionMode)));
});

test("체육관 배치구역은 인원당 2.6제곱미터로 계산된다", () => {
  const zone = createCapacityZone(5, { x: 50, y: 50 });
  assert.equal(zone.capacity, 5);
  assert.equal(zone.areaM2, 13);
  assert.ok(zone.w > 0 && zone.h > 0);
});

test("체육관 50명 배치구역도 2.6제곱미터 기준으로 생성된다", () => {
  const zone = createCapacityZone(50, { x: 50, y: 50 });
  assert.equal(zone.capacity, 50);
  assert.equal(zone.areaM2, 130);
  assert.ok(zone.w > 35 && zone.h > 35);
});
