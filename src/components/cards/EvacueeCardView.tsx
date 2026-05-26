import { tagLabel } from "@/domain/tags";
import type { EvacueePersonCard } from "@/domain/types";

export function EvacueeCardView({
  card,
  onRegister,
  registered
}: {
  card: EvacueePersonCard;
  onRegister?: () => void;
  registered?: boolean;
}) {
  return (
    <article
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "person", targetId: String(card.deckNo) }));
      }}
      className="rounded-md border border-teal-200 bg-white p-3 shadow-sm"
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-tealops">이재민 카드 #{card.deckNo}</p>
          <h3 className="mt-1 text-[18px] font-bold leading-6">{card.personLabel}</h3>
        </div>
        <span className="rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-600">{card.householdNo}세대</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-[12px]">
        <div>
          <dt className="text-slate-500">연령/성별</dt>
          <dd className="font-semibold">{card.age ?? "미상"}세 · {card.sex ?? "미상"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">관계</dt>
          <dd className="font-semibold">{card.relationshipText}</dd>
        </div>
      </dl>
      <p className="mt-3 rounded bg-slate-50 p-2 text-[12px] leading-5 text-slate-700">{card.householdText}</p>
      {card.specialNotes ? <p className="mt-2 text-[12px] leading-5 text-amber-800">{card.specialNotes}</p> : null}
      {card.vulnerabilityTags.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {card.vulnerabilityTags.map((tag) => (
            <span key={tag} className="rounded bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">
              {tagLabel(tag)}
            </span>
          ))}
        </div>
      ) : null}
      {onRegister ? (
        <button
          onClick={onRegister}
          className="mt-3 w-full rounded-md bg-tealops px-3 py-2 text-[13px] font-bold text-white disabled:bg-slate-300"
          disabled={registered}
        >
          {registered ? "등록 완료" : "이재민 현황에 등록"}
        </button>
      ) : null}
    </article>
  );
}
