import type { RuleWarning, TrainingSession } from "@/domain/types";

export interface AiCoachResponse {
  summary: string;
  criticalIssues: string[];
  goodDecisions: string[];
  recommendedNextActions: string[];
  questionsForTrainees: string[];
  aarDraft: string;
}

export function mockAiReview(session: TrainingSession, warnings: RuleWarning[]): AiCoachResponse {
  const critical = warnings.filter((warning) => warning.severity === "critical");
  return {
    summary: `${session.settings.teamName} 세션은 카드 ${session.revealedDeckNos.length}장을 공개했고, 현재 핵심 경고 ${critical.length}건이 있습니다.`,
    criticalIssues: critical.slice(0, 4).map((warning) => warning.message),
    goodDecisions: [
      "카드 공개와 등록, 배치 변경이 의사결정 로그에 저장되고 있습니다.",
      session.resources.length ? "운영 자원을 지도에 배치해 이벤트 대응 근거를 남겼습니다." : "검증 탭을 통해 필요한 운영 자원을 확인할 수 있습니다."
    ],
    recommendedNextActions: warnings.slice(0, 4).map((warning) => warning.recommendedAction),
    questionsForTrainees: [
      "감염 의심자와 일반 이재민을 분리한 근거를 설명할 수 있나요?",
      "물자 하역 구역과 이재민 이동 동선이 충돌하지 않나요?",
      "완료 처리한 이벤트는 담당자와 처리결과가 모두 기록되어 있나요?"
    ],
    aarDraft: "룰 기반 검증 결과를 중심으로 취약자 배려, 공간 수용성, 이벤트 처리 완료율을 AAR에 반영하세요."
  };
}
