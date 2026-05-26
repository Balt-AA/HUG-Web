import { aarToMarkdown } from "@/domain/aar";
import type { AarReportData } from "@/domain/types";
import { downloadText, objectsToCsv } from "@/lib/export";
import { ScorePanel } from "./ScorePanel";

export function AarReport({ report }: { report: AarReportData }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[20px] font-bold">AAR 보고서</h2>
          <p className="text-[13px] text-slate-500">{report.overview.teamName} · {report.overview.startedAt}</p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold" onClick={() => downloadText("web-hug-aar.md", aarToMarkdown(report), "text/markdown;charset=utf-8")}>Markdown</button>
          <button className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold" onClick={() => downloadText("web-hug-aar.json", JSON.stringify(report, null, 2), "application/json;charset=utf-8")}>JSON</button>
          <button className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold" onClick={() => downloadText("web-hug-space.csv", objectsToCsv(report.spaceSummary), "text/csv;charset=utf-8")}>CSV</button>
          <button className="rounded-md bg-ink px-3 py-2 text-[12px] font-bold text-white" onClick={() => window.print()}>인쇄</button>
        </div>
      </div>
      <ScorePanel score={report.score} />
      <section className="grid gap-3 md:grid-cols-4">
        {[
          ["공개 세대카드", report.overview.revealedEvacuees],
          ["공개 이벤트카드", report.overview.revealedEvents],
          ["등록 이재민", report.overview.registeredEvacuees],
          ["배치 완료 세대", report.overview.placedHouseholds]
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border border-slate-200 bg-white p-3">
            <p className="text-[12px] text-slate-500">{label}</p>
            <p className="mt-1 text-[22px] font-bold">{value}</p>
          </div>
        ))}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="주요 위반사항">
          {report.warnings.slice(0, 8).map((warning, index) => <p key={index} className="rounded bg-slate-50 p-2 text-[12px]">{warning.message}</p>)}
        </Panel>
        <Panel title="개선이 필요한 점">
          {report.improvements.map((item) => <p key={item} className="rounded bg-slate-50 p-2 text-[12px]">{item}</p>)}
        </Panel>
        <Panel title="잘한 점">
          {report.goodPoints.map((item) => <p key={item} className="rounded bg-slate-50 p-2 text-[12px]">{item}</p>)}
        </Panel>
        <Panel title="다음 훈련 권고사항">
          {report.nextRecommendations.map((item) => <p key={item} className="rounded bg-slate-50 p-2 text-[12px]">{item}</p>)}
        </Panel>
      </section>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-slate-200 bg-white p-3">
      <h3 className="mb-2 text-[14px] font-bold">{title}</h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
