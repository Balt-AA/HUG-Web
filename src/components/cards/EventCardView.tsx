import type { EventCard } from "@/domain/types";

export function EventCardView({ card, onCreateLedger, ledgerStarted }: { card: EventCard; onCreateLedger?: () => void; ledgerStarted?: boolean }) {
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
      {onCreateLedger ? (
        <button onClick={onCreateLedger} disabled={ledgerStarted} className="mt-3 w-full rounded-md bg-ink px-3 py-2 text-[13px] font-bold text-white disabled:bg-slate-300">
          {ledgerStarted ? "접수행 작성 중" : "수기 접수행 추가"}
        </button>
      ) : null}
    </article>
  );
}
