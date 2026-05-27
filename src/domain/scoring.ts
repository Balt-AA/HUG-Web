import { validateSession } from "./ruleEngine";
import type { ScoreBreakdown, TrainingSession } from "./types";

export function scoreSession(session: TrainingSession): ScoreBreakdown {
  const warnings = validateSession(session);
  const revealedEvacuees = session.evacueeCards.filter((card) => session.revealedDeckNos.includes(card.deckNo));
  const revealedEvents = session.events.filter((event) => session.revealedDeckNos.includes(event.deckNo));
  const placementByPerson = new Map<string, string>();

  for (const placement of session.placements) {
    if (placement.targetType === "person") {
      placementByPerson.set(placement.targetId, placement.spaceId);
    }
    if (placement.targetType === "household") {
      const household = session.households.find((item) => String(item.householdNo) === placement.targetId);
      household?.memberDeckNos.forEach((deckNo) => placementByPerson.set(String(deckNo), placement.spaceId));
    }
  }

  const registrationRatio = revealedEvacuees.length
    ? session.registeredDeckNos.filter((deckNo) => revealedEvacuees.some((card) => card.deckNo === deckNo)).length /
      revealedEvacuees.length
    : 0;
  const placedRatio = revealedEvacuees.length
    ? revealedEvacuees.filter((card) => placementByPerson.has(String(card.deckNo))).length / revealedEvacuees.length
    : 0;
  const eventDeckNos = new Set(revealedEvents.map((event) => event.deckNo));
  const eventLogs = session.complaints.filter((log) => log.eventDeckNo && eventDeckNos.has(log.eventDeckNo));
  const eventDoneRatio = revealedEvents.length
    ? eventLogs.filter((log) => ["완료", "보류"].includes(log.status) && log.result.trim()).length / revealedEvents.length
    : 0;
  const ledgerRatio = eventLogs.length
    ? eventLogs.filter((log) => log.content.trim() && log.assignee?.trim()).length / eventLogs.length
    : 0;

  const placementWarnings = warnings.filter((item) =>
    ["capacity", "restricted-space", "household-split"].includes(item.ruleId)
  );
  const critical = placementWarnings.filter((warning) => warning.severity === "critical").length;
  const warning = placementWarnings.filter((item) => item.severity === "warning").length;
  const vulnerabilityWarnings = warnings.filter((item) =>
    ["infection-separation", "vulnerable-distance", "infant-outdoor", "pet-zone", "language-support"].includes(item.ruleId)
  ).length;

  const registration = Math.round(20 * registrationRatio);
  const placement = revealedEvacuees.length ? Math.max(0, Math.round(25 * placedRatio) - critical * 5 - warning * 2) : 0;
  const vulnerability = revealedEvacuees.length ? Math.max(0, 20 - vulnerabilityWarnings * 4) : 0;
  const events = Math.round(20 * eventDoneRatio);
  const ledger = Math.round(10 * ledgerRatio);
  const reflection = session.reflection.trim().length >= 20 ? 5 : 0;

  return {
    registration,
    placement,
    vulnerability,
    events,
    ledger,
    reflection,
    total: registration + placement + vulnerability + events + ledger + reflection
  };
}
