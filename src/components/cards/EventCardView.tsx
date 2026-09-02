import { MapPin } from "lucide-react";
import type { EventCard, ResourceType } from "@/domain/types";

export function EventCardView({
  card,
  onCreateLedger,
  ledgerStarted,
  onBeginPlacement
}: {
  card: EventCard;
  onCreateLedger?: () => void;
  ledgerStarted?: boolean;
  onBeginPlacement?: (resourceType: ResourceType, eventDeckNo: number, preferredWorkspace?: "school" | "gym" | "outdoor") => void;
}) {
  const placementRequired = card.actionMode === "placement";
  return (
    <article className={`rounded-md border p-3 shadow-sm ${placementRequired ? "border-emerald-300 bg-emerald-100" : "border-slate-300 bg-white"}`}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className={`text-[11px] font-bold ${placementRequired ? "text-emerald-800" : "text-slate-600"}`}>이벤트 카드 #{card.deckNo}</p>
          <h3 className="mt-1 text-[17px] font-bold leading-6">{card.category}</h3>
        </div>
        <span className="rounded border border-black/10 bg-white/70 px-2 py-1 text-[11px] text-slate-700">{placementRequired ? "배치 필요" : "처리·기록"}</span>
      </div>
      <p className="text-[13px] leading-5 text-slate-800">{card.content}</p>
      <div className="mt-3">
        <p className="text-[11px] font-bold text-slate-500">대응 필요 항목</p>
        <ul className="mt-1 space-y-1 text-[12px] leading-5 text-slate-700">
          {card.expectedActions.map((action) => (
            <li key={action}>- {action}</li>
          ))}
        </ul>
      </div>
      {card.relatedResources?.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {card.relatedResources.map((resource) => (
            <span key={resource} className="rounded bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
              {resource}
            </span>
          ))}
        </div>
      ) : null}
      {placementRequired && card.placementHints?.length ? (
        <div className="mt-3 space-y-2 border-t border-emerald-300 pt-3">
          <p className="text-[11px] font-bold text-emerald-900">권장 배치 후보</p>
          {card.placementHints.map((hint) => (
            <div key={hint.resourceType} className="rounded border border-emerald-200 bg-white/80 p-2 text-[11px] leading-4 text-slate-700">
              <p className="font-bold text-slate-900">{hint.resourceType}</p>
              <p className="mt-1">{hint.candidateLabels.join(" · ")}</p>
              <p className="mt-1 text-slate-500">{hint.guidance}</p>
              {onBeginPlacement ? (
                <button type="button" onClick={() => onBeginPlacement(hint.resourceType, card.deckNo, hint.preferredWorkspace)} className="mt-2 inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1.5 text-[11px] font-bold text-white">
                  <MapPin size={12} /> 배치하기
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {onCreateLedger ? (
        <button onClick={onCreateLedger} disabled={ledgerStarted} className="mt-3 w-full rounded-md bg-ink px-3 py-2 text-[13px] font-bold text-white disabled:bg-slate-300">
          {ledgerStarted ? "접수행 작성 중" : "수기 접수행 추가"}
        </button>
      ) : null}
    </article>
  );
}
