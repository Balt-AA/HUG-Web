import { countPersonsInSpace, getSpaceCapacity, validateSession } from "./ruleEngine";
import { scoreSession } from "./scoring";
import type { AarReportData, TrainingSession } from "./types";

export function generateAar(session: TrainingSession): AarReportData {
  const warnings = validateSession(session);
  const score = scoreSession(session);
  const revealedEvents = session.events.filter((event) => session.revealedDeckNos.includes(event.deckNo));
  const placedHouseholds = new Set(
    session.placements.filter((placement) => placement.targetType === "household").map((placement) => placement.targetId)
  ).size;

  return {
    overview: {
      teamName: session.settings.teamName,
      startedAt: session.settings.startedAt,
      completedAt: session.completedAt,
      revealedEvacuees: session.evacueeCards.filter((card) => session.revealedDeckNos.includes(card.deckNo)).length,
      revealedEvents: revealedEvents.length,
      registeredEvacuees: session.registeredDeckNos.length,
      placedHouseholds,
    },
    warnings,
    score,
    completedEvents: session.complaints.filter((log) => log.status === "완료"),
    pendingEvents: session.complaints.filter((log) => log.status !== "완료"),
    spaceSummary: session.mapSpaces
      .map((space) => ({
        spaceId: space.id,
        label: space.label,
        persons: countPersonsInSpace(space.id, session.placements, session.households, session.evacueeCards),
        households: session.placements.filter((placement) => placement.spaceId === space.id && placement.targetType === "household").length,
        capacity: getSpaceCapacity(space, session.settings.areaStandard)
      }))
      .filter((item) => item.persons > 0 || item.households > 0),
    goodPoints: [
      session.registeredDeckNos.length > 0 ? "공개된 이재민을 대장에 등록하며 접수 흐름을 유지했습니다." : "훈련 흐름을 시작하고 카드 공개 로그를 남겼습니다.",
      session.resources.length > 0 ? "지도에 운영 자원을 직접 배치해 공간 운영 판단을 기록했습니다." : "공간배치 검증을 통해 보완할 자원을 확인했습니다."
    ],
    improvements: warnings.slice(0, 5).map((warning) => warning.message),
    nextRecommendations: [
      "취약자와 감염 의심자를 먼저 식별한 뒤 1층·양호실 접근성을 기준으로 우선 배치하세요.",
      "이벤트 카드 공개 직후 대장 행의 담당, 처리결과, 관련 위치를 함께 채우는 습관을 반복하세요.",
      "물자·차량·언론·방문 동선은 운동장·주차장 자원 배치와 함께 검증하세요."
    ],
    timeline: session.decisionLogs
  };
}

export function aarToMarkdown(report: AarReportData): string {
  return `# Web-HUG AAR 보고서

## 훈련 개요
- 팀명: ${report.overview.teamName}
- 시작: ${report.overview.startedAt}
- 종료: ${report.overview.completedAt ?? "미종료"}
- 공개 세대카드: ${report.overview.revealedEvacuees}
- 공개 이벤트카드: ${report.overview.revealedEvents}
- 등록 이재민: ${report.overview.registeredEvacuees}
- 배치 완료 세대: ${report.overview.placedHouseholds}

## 자동 평가
- 총점: ${report.score.total}/100
- 등록 ${report.score.registration}/20, 배치 ${report.score.placement}/25, 취약자 ${report.score.vulnerability}/20, 이벤트 ${report.score.events}/20, 대장 ${report.score.ledger}/10, 성찰 ${report.score.reflection}/5

## 주요 위반 및 권고
${report.warnings.map((warning) => `- [${warning.severity}] ${warning.message} (${warning.recommendedAction})`).join("\n") || "- 주요 경고 없음"}

## 이벤트 대응
- 완료: ${report.completedEvents.length}
- 미완료/보류: ${report.pendingEvents.length}

## 잘한 점
${report.goodPoints.map((item) => `- ${item}`).join("\n")}

## 개선이 필요한 점
${report.improvements.map((item) => `- ${item}`).join("\n") || "- 현재 기록 기준 주요 개선점 없음"}

## 다음 훈련 권고
${report.nextRecommendations.map((item) => `- ${item}`).join("\n")}
`;
}
