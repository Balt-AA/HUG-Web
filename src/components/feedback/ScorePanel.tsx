import type { ScoreBreakdown } from "@/domain/types";

export function ScorePanel({ score }: { score: ScoreBreakdown }) {
  return (
    <div className="thin-scrollbar h-full overflow-auto rounded-md border border-slate-200 bg-white p-3">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h3 className="text-[14px] font-bold">평가표</h3>
          <p className="mt-1 text-[11px] text-slate-500">공개된 카드와 실제 수기작성·배치 결과만 반영됩니다.</p>
        </div>
        <p className="text-[24px] font-bold text-tealops">{score.total}<span className="text-[13px] text-slate-500">/100</span></p>
      </div>
      {(["casePlacement", "eventHandling"] as const).map((section) => (
        <section key={section} className="mb-4">
          <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2 text-[12px] font-bold">
            <span>{section === "casePlacement" ? "사례배치" : "이벤트 처리"}</span>
            <span>{score[section]}/50</span>
          </div>
          <div className="space-y-2">
            {score.criteria.filter((item) => item.section === section).map((item, index) => (
              <div key={item.id} className="rounded border border-slate-200 p-2 text-[11px]">
                <div className="flex gap-2">
                  <span className="font-bold text-slate-500">{index + 1}.</span>
                  <p className="min-w-0 flex-1 leading-4">{item.label}</p>
                  <span className="font-bold text-tealops">{item.score}/5</span>
                </div>
                <p className="mt-1 pl-5 text-slate-500">{item.evidence}</p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
