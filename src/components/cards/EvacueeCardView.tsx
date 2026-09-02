import { tagLabel } from "@/domain/tags";
import type { EvacueePersonCard } from "@/domain/types";

const statusStyle = {
  destroyed: { label: "완파", className: "border-rose-300 bg-rose-100" },
  half_damaged: { label: "반파", className: "border-amber-300 bg-amber-100" },
  partial_damaged: { label: "부분파손", className: "border-sky-300 bg-sky-100" },
  temporary: { label: "일시대피자", className: "border-slate-300 bg-white" }
} as const;

export function EvacueeCardView({
  card,
  onRegister,
  registered
}: {
  card: EvacueePersonCard;
  onRegister?: () => void;
  registered?: boolean;
}) {
  const style = statusStyle[card.residenceStatus];
  return (
    <article
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "person", targetId: String(card.deckNo) }));
      }}
      className={`rounded-md border p-3 shadow-sm ${style.className}`}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-slate-700">이재민 카드 #{card.deckNo}</p>
        </div>
        <span className="rounded border border-black/10 bg-white/70 px-2 py-1 text-[11px] text-slate-700">{card.householdNo}세대 · {style.label}</span>
      </div>
      <section className="rounded-md border-2 border-red-700 bg-white px-3 py-2 shadow-sm">
        <p className="text-[10px] font-black text-red-800">주인공</p>
        <h3 className="mt-0.5 text-[19px] font-black leading-6 text-slate-950">{card.personLabel}</h3>
        <p className="mt-1 text-[12px] font-bold text-slate-700">{card.age ?? "연령 미상"}{card.age != null ? "세" : ""} · {card.sex ?? "성별 미상"} · {card.relationshipText}</p>
      </section>
      <p className="mt-3 rounded bg-white/70 p-2 text-[12px] leading-5 text-slate-700">{card.householdText}</p>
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
          {registered ? "등록행 작성 중" : "수기 등록행 추가"}
        </button>
      ) : null}
    </article>
  );
}
