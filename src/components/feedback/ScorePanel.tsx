import type { ScoreBreakdown } from "@/domain/types";

const rows: Array<[keyof ScoreBreakdown, string, number]> = [
  ["registration", "이재민 등록 완성도", 20],
  ["placement", "공간배치 적정성", 25],
  ["vulnerability", "취약자·감염·반려동물 배려", 20],
  ["events", "이벤트 처리 적정성", 20],
  ["ledger", "문서대장 기록 충실도", 10],
  ["reflection", "훈련 종료 후 성찰 입력", 5]
];

export function ScorePanel({ score }: { score: ScoreBreakdown }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="mb-3 flex items-end justify-between">
        <h3 className="text-[14px] font-bold">자동 평가 점수</h3>
        <p className="text-[24px] font-bold text-tealops">{score.total}<span className="text-[13px] text-slate-500">/100</span></p>
      </div>
      <div className="space-y-2">
        {rows.map(([key, label, max]) => (
          <div key={key}>
            <div className="mb-1 flex justify-between text-[11px]">
              <span>{label}</span>
              <span>{score[key]}/{max}</span>
            </div>
            <div className="h-2 rounded bg-slate-100">
              <div className="h-2 rounded bg-tealops" style={{ width: `${Math.min(100, (Number(score[key]) / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
