import assert from "node:assert/strict";
import test from "node:test";
import { validateSession } from "./ruleEngine";
import type { TrainingSession } from "./types";

function baseSession(): TrainingSession {
  return {
    settings: {
      teamName: "테스트",
      actorName: "tester",
      role: "trainee",
      mode: "기본",
      areaStandard: "initial",
      deckMode: "integrated",
      durationMinutes: 90,
      startedAt: new Date().toISOString()
    },
    deck: [],
    revealedDeckNos: [],
    registeredDeckNos: [],
    households: [{ householdNo: 1, memberDeckNos: [1, 2], householdHeadText: "홍길동", memberCount: 2, specialNotes: "", registrationStatus: "registered" }],
    evacueeCards: [
      { type: "evacuee", deckNo: 1, householdNo: 1, personLabel: "홍길동", age: 80, sex: "남", relationshipText: "세대주", householdText: "1세대", specialNotes: "고령", vulnerabilityTags: ["elderly"], rawText: "" },
      { type: "evacuee", deckNo: 2, householdNo: 1, personLabel: "홍길순", age: 78, sex: "여", relationshipText: "배우자", householdText: "1세대", specialNotes: "기침과 고열", vulnerabilityTags: ["infection_risk"], rawText: "" }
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
