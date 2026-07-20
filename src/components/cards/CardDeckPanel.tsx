"use client";

import { ChevronRight, Layers } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getCurrentCard, nextCard } from "@/domain/deck";
import type { DeckCard } from "@/domain/types";
import { EvacueeCardView } from "./EvacueeCardView";
import { EventCardView } from "./EventCardView";

export function CardDeckPanel({
  deck,
  revealedDeckNos,
  registeredDeckNos,
  complaintDeckNos,
  deckMode,
  canDraw,
  canRegister,
  canCreateComplaint,
  onDraw,
  onDrawEvent,
  onRegister,
  onCreateComplaint
}: {
  deck: DeckCard[];
  revealedDeckNos: number[];
  registeredDeckNos: number[];
  complaintDeckNos: number[];
  deckMode: "integrated" | "evacuees-first" | "manual-events";
  canDraw: boolean;
  canRegister: boolean;
  canCreateComplaint: boolean;
  onDraw: () => void;
  onDrawEvent: () => void;
  onRegister: (deckNo: number) => void;
  onCreateComplaint: (deckNo: number) => void;
}) {
  const latest = getCurrentCard(deck, revealedDeckNos);
  const [cardTab, setCardTab] = useState<"evacuee" | "event">("evacuee");
  const [selectedDeckNo, setSelectedDeckNo] = useState<number>();
  useEffect(() => {
    if (latest) {
      setCardTab(latest.type);
      setSelectedDeckNo(undefined);
    }
  }, [latest]);
  const revealedCards = useMemo(
    () => revealedDeckNos.map((deckNo) => deck.find((card) => card.deckNo === deckNo)).filter(Boolean) as DeckCard[],
    [deck, revealedDeckNos]
  );
  const tabCards = revealedCards.filter((card) => card.type === cardTab);
  const current = tabCards.find((card) => card.deckNo === selectedDeckNo) ?? tabCards.at(-1);
  const upcoming = deckMode === "manual-events"
    ? deck.find((card) => card.type === "evacuee" && !revealedDeckNos.includes(card.deckNo))
    : nextCard(deck, revealedDeckNos);
  const upcomingEvent = deck.find((card) => card.type === "event" && !revealedDeckNos.includes(card.deckNo));
  const previous = tabCards.filter((card) => card.deckNo !== current?.deckNo);
  const evacueeCount = revealedCards.filter((card) => card.type === "evacuee").length;
  const eventCount = revealedCards.filter((card) => card.type === "event").length;

  return (
    <aside className="flex min-h-0 flex-col rounded-md border border-slate-200 bg-white shadow-panel">
      <div className="border-b border-slate-200 p-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-bold">
            <Layers size={16} /> 카드덱
          </h2>
          <span className="text-[12px] text-slate-500">{revealedDeckNos.length}/{deck.length}</span>
        </div>
        <button
          onClick={onDraw}
          disabled={!upcoming || !canDraw}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-ink px-3 py-2 text-[13px] font-bold text-white disabled:bg-slate-300"
        >
          다음 카드 공개 <ChevronRight size={16} />
        </button>
        {deckMode === "manual-events" ? (
          <button onClick={onDrawEvent} disabled={!upcomingEvent || !canDraw} className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-emerald-600 bg-white px-3 py-2 text-[12px] font-bold text-emerald-800 disabled:border-slate-200 disabled:text-slate-400">
            이벤트 카드 수동 공개 <ChevronRight size={15} />
          </button>
        ) : null}
        {upcoming ? <p className="mt-2 text-[11px] text-slate-500">다음 deckNo: {upcoming.deckNo}</p> : <p className="mt-2 text-[11px] text-slate-500">모든 카드가 공개되었습니다.</p>}
      </div>
      <div className="grid grid-cols-2 border-b border-slate-200 p-2">
        <button onClick={() => setCardTab("evacuee")} className={`rounded px-2 py-2 text-[12px] font-bold ${cardTab === "evacuee" ? "bg-rose-100 text-rose-900" : "text-slate-500"}`}>세대카드 {evacueeCount}</button>
        <button onClick={() => setCardTab("event")} className={`rounded px-2 py-2 text-[12px] font-bold ${cardTab === "event" ? "bg-emerald-100 text-emerald-900" : "text-slate-500"}`}>이벤트 카드 {eventCount}</button>
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-1 border-b border-slate-200 px-3 py-2 text-[9px] text-slate-600">
        <Legend color="bg-rose-200" label="완파" /><Legend color="bg-amber-200" label="반파" /><Legend color="bg-sky-200" label="부분파손" /><Legend color="bg-white" label="일시대피" /><Legend color="bg-emerald-200" label="배치 이벤트" />
      </div>
      <div className="thin-scrollbar min-h-0 flex-1 overflow-auto p-3">
        {selectedDeckNo != null && current?.deckNo === selectedDeckNo ? (
          <div className="mb-2 flex items-center justify-between rounded bg-slate-100 px-2 py-1.5 text-[11px]">
            <span className="font-bold text-slate-600">이전 카드 #{selectedDeckNo} 다시 보는 중</span>
            <button onClick={() => setSelectedDeckNo(undefined)} className="font-bold text-tealops underline">최신 카드로</button>
          </div>
        ) : null}
        {current ? (
          current.type === "evacuee" ? (
            <EvacueeCardView
              card={current}
              onRegister={canRegister ? () => onRegister(current.deckNo) : undefined}
              registered={registeredDeckNos.includes(current.deckNo)}
            />
          ) : (
            <EventCardView card={current} onCreateLedger={canCreateComplaint ? () => onCreateComplaint(current.deckNo) : undefined} ledgerStarted={complaintDeckNos.includes(current.deckNo)} />
          )
        ) : (
          <div className="rounded-md border border-dashed border-slate-300 p-4 text-[13px] leading-5 text-slate-500">
            이 유형의 공개된 카드가 없습니다. 다음 카드 공개를 눌러 훈련을 진행하세요.
          </div>
        )}
        <h3 className="mt-5 text-[12px] font-bold text-slate-500">이전 카드</h3>
        <p className="mt-1 text-[10px] leading-4 text-slate-400">카드를 클릭하면 전체 내용을 다시 확인하고 재등록·재배치할 수 있습니다.</p>
        <div className="mt-2 space-y-2">
          {previous.slice().reverse().map((card) => (
            <button
              type="button"
              onClick={() => setSelectedDeckNo(card.deckNo)}
              key={`${card.type}-${card.deckNo}`}
              className={`block w-full rounded border p-2 text-left text-[12px] hover:border-tealops ${card.type === "event" ? (card.actionMode === "placement" ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white") : card.residenceStatus === "destroyed" ? "border-rose-200 bg-rose-50" : card.residenceStatus === "half_damaged" ? "border-amber-200 bg-amber-50" : card.residenceStatus === "partial_damaged" ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white"}`}
            >
              <span className="font-bold">#{card.deckNo}</span> {card.type === "evacuee" ? card.personLabel : card.content}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className={`h-2.5 w-2.5 border border-black/10 ${color}`} />{label}</span>;
}
