import type { EventCard } from "@/domain/types";

export function EventCardView({ card }: { card: EventCard }) {
  return (
    <article className="rounded-md border border-amber-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-amberops">이벤트 카드 #{card.deckNo}</p>
          <h3 className="mt-1 text-[17px] font-bold leading-6">{card.category}</h3>
        </div>
        <span className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800">EVENT {card.sequence}</span>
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
    </article>
  );
}
