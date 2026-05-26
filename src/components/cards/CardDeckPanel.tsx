import { ChevronRight, Layers } from "lucide-react";
import { getCurrentCard, nextCard } from "@/domain/deck";
import type { DeckCard } from "@/domain/types";
import { EvacueeCardView } from "./EvacueeCardView";
import { EventCardView } from "./EventCardView";

export function CardDeckPanel({
  deck,
  revealedDeckNos,
  registeredDeckNos,
  onDraw,
  onRegister
}: {
  deck: DeckCard[];
  revealedDeckNos: number[];
  registeredDeckNos: number[];
  onDraw: () => void;
  onRegister: (deckNo: number) => void;
}) {
  const current = getCurrentCard(deck, revealedDeckNos);
  const upcoming = nextCard(deck, revealedDeckNos);
  const previous = revealedDeckNos
    .slice(0, -1)
    .map((deckNo) => deck.find((card) => card.deckNo === deckNo))
    .filter(Boolean) as DeckCard[];

  return (
    <aside className="flex min-h-0 flex-col rounded-md border border-slate-200 bg-white shadow-panel">
      <div className="border-b border-slate-200 p-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-bold">
            <Layers size={16} /> 통합 카드덱
          </h2>
          <span className="text-[12px] text-slate-500">{revealedDeckNos.length}/{deck.length}</span>
        </div>
        <button
          onClick={onDraw}
          disabled={!upcoming}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-ink px-3 py-2 text-[13px] font-bold text-white disabled:bg-slate-300"
        >
          다음 카드 공개 <ChevronRight size={16} />
        </button>
        {upcoming ? <p className="mt-2 text-[11px] text-slate-500">다음 deckNo: {upcoming.deckNo}</p> : <p className="mt-2 text-[11px] text-slate-500">모든 카드가 공개되었습니다.</p>}
      </div>
      <div className="thin-scrollbar min-h-0 flex-1 overflow-auto p-3">
        {current ? (
          current.type === "evacuee" ? (
            <EvacueeCardView
              card={current}
              onRegister={() => onRegister(current.deckNo)}
              registered={registeredDeckNos.includes(current.deckNo)}
            />
          ) : (
            <EventCardView card={current} />
          )
        ) : (
          <div className="rounded-md border border-dashed border-slate-300 p-4 text-[13px] leading-5 text-slate-500">
            새 훈련을 시작한 뒤 다음 카드 공개를 누르면 세대카드와 이벤트카드가 deckNo 순서로 공개됩니다.
          </div>
        )}
        <h3 className="mt-5 text-[12px] font-bold text-slate-500">이전 카드</h3>
        <div className="mt-2 space-y-2">
          {previous.slice(-12).reverse().map((card) => (
            <div key={`${card.type}-${card.deckNo}`} className="rounded border border-slate-200 bg-slate-50 p-2 text-[12px]">
              <span className="font-bold">#{card.deckNo}</span> {card.type === "evacuee" ? card.personLabel : card.content}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
