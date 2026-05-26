import { validateSession } from "./ruleEngine";
import type { ScoreBreakdown, TrainingSession } from "./types";

export function scoreSession(session: TrainingSession): ScoreBreakdown {
  const warnings = validateSession(session);
  const revealedEvacuees = session.evacueeCards.filter((card) => session.revealedDeckNos.includes(card.deckNo));
  const registrationRatio = revealedEvacuees.length
    ? session.registeredDeckNos.filter((deckNo) => revealedEvacuees.some((card) => card.deckNo === deckNo)).length /
      revealedEvacuees.length
    : 1;
  const eventLogs = session.complaints.filter((log) => log.eventDeckNo);
  const eventDoneRatio = eventLogs.length
    ? eventLogs.filter((log) => ["완료", "보류"].includes(log.status) && log.result.trim()).length / eventLogs.length
    : 1;

  const critical = warnings.filter((warning) => warning.severity === "critical").length;
  const warning = warnings.filter((item) => item.severity === "warning").length;
  const vulnerabilityWarnings = warnings.filter((item) =>
    ["infection-separation", "vulnerable-distance", "infant-outdoor", "pet-zone", "language-support"].includes(item.ruleId)
  ).length;

  const registration = Math.round(20 * registrationRatio);
  const placement = Math.max(0, 25 - critical * 5 - warning * 2);
  const vulnerability = Math.max(0, 20 - vulnerabilityWarnings * 4);
  const events = Math.round(20 * eventDoneRatio);
  const ledger = Math.max(0, 10 - session.complaints.filter((log) => !log.content.trim() || !log.assignee?.trim()).length);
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
