import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import type { RuleWarning } from "@/domain/types";

export function RuleWarnings({ warnings }: { warnings: RuleWarning[] }) {
  const icon = (severity: RuleWarning["severity"]) => {
    if (severity === "critical") return <ShieldAlert size={15} />;
    if (severity === "warning") return <AlertTriangle size={15} />;
    return <Info size={15} />;
  };
  const tone = (severity: RuleWarning["severity"]) => {
    if (severity === "critical") return "border-red-200 bg-red-50 text-red-800";
    if (severity === "warning") return "border-amber-200 bg-amber-50 text-amber-900";
    return "border-sky-200 bg-sky-50 text-sky-800";
  };
  return (
    <div className="thin-scrollbar h-full overflow-auto space-y-2">
      {warnings.map((warning, index) => (
        <div key={`${warning.ruleId}-${warning.targetId}-${index}`} className={`rounded-md border p-2 ${tone(warning.severity)}`}>
          <p className="flex items-center gap-2 text-[12px] font-bold">{icon(warning.severity)} {warning.message}</p>
          <p className="mt-1 text-[11px] leading-4">{warning.recommendedAction}</p>
        </div>
      ))}
      {!warnings.length ? <p className="rounded-md border border-teal-200 bg-teal-50 p-3 text-[12px] text-teal-800">현재 기준으로 즉시 조치가 필요한 경고가 없습니다.</p> : null}
    </div>
  );
}
