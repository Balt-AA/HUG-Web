import { validateSession } from "./ruleEngine";
import { scoreSession } from "./scoring";
import type { TrainingSession } from "./types";

export interface TrainingRecordStats {
  revealedCards: number;
  registeredEvacuees: number;
  placedHouseholds: number;
  placedResources: number;
  complaintsTotal: number;
  complaintsCompleted: number;
  warningsTotal: number;
  warningsCritical: number;
}

export interface TrainingRecord {
  id: string;
  teamCode?: string;
  teamName: string;
  instructorName: string;
  mode: string;
  startedAt: string;
  completedAt: string;
  score: { casePlacement: number; eventHandling: number; total: number };
  stats: TrainingRecordStats;
  session: TrainingSession;
}

export function buildTrainingRecord(id: string, session: TrainingSession, instructorName?: string): TrainingRecord {
  const score = scoreSession(session);
  const warnings = validateSession(session);
  return {
    id,
    teamCode: session.settings.sharedCode,
    teamName: session.settings.teamName,
    instructorName: instructorName ?? session.settings.actorName,
    mode: session.settings.mode,
    startedAt: session.settings.startedAt,
    completedAt: session.completedAt ?? new Date().toISOString(),
    score: { casePlacement: score.casePlacement, eventHandling: score.eventHandling, total: score.total },
    stats: {
      revealedCards: session.revealedDeckNos.length,
      registeredEvacuees: session.registeredDeckNos.length,
      placedHouseholds: new Set(session.placements.filter((placement) => placement.targetType === "household").map((placement) => placement.targetId)).size,
      placedResources: session.resources.length,
      complaintsTotal: session.complaints.length,
      complaintsCompleted: session.complaints.filter((log) => log.status === "완료").length,
      warningsTotal: warnings.length,
      warningsCritical: warnings.filter((warning) => warning.severity === "critical").length
    },
    session
  };
}
