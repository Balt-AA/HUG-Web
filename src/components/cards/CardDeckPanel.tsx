"use client";

import { ChevronRight, Hash, Layers } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getCurrentCard, nextCard } from "@/domain/deck";
import type { DeckCard, ResourceType, TrainingSettings } from "@/domain/types";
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
  onDrawNumber,
  onDrawEvent,
  onRegister,
  onCreateComplaint,
  onBeginEventPlacement
}: {
  deck: DeckCard[];
  revealedDeckNos: number[];
  registeredDeckNos: number[];
  complaintDeckNos: number[];
  deckMode: TrainingSettings["deckMode"];
  canDraw: boolean;
  canRegister: boolean;
  canCreateComplaint: boolean;
  onDraw: () => void;
  onDrawNumber: (deckNo: number) => Promise<boolean>;
  onDrawEvent: () => void;
  onRegister: (deckNo: number) => void;
  onCreateComplaint: (deckNo: number) => void;
  onBeginEventPlacement: (resourceType: ResourceType, eventDeckNo: number, preferredWorkspace?: "school" | "gym" | "outdoor") => void;
}) {
  const latest = getCurrentCard(deck, revealedDeckNos);
  const [cardTab, setCardTab] = useState<"evacuee" | "event">("evacuee");
  const [selectedDeckNo, setSelectedDeckNo] = useState<number>();
  const [requestedDeckNo, setRequestedDeckNo] = useState("");
  const [drawMessage, setDrawMessage] = useState<{ tone: "error" | "success" | "pending"; text: string }>();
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

  async function drawRequestedCard() {
    const deckNo = Number(requestedDeckNo);
    const card = deck.find((item) => item.deckNo === deckNo);
    if (!Number.isInteger(deckNo) || !card) {
      setDrawMessage({ tone: "error", text: "해당 번호의 카드를 찾을 수 없습니다." });
      return;
    }
    const typeLabel = card.type === "evacuee" ? "이재민" : "이벤트";
    if (revealedDeckNos.includes(deckNo)) {
      setDrawMessage({ tone: "error", text: `${typeLabel} 카드 #${deckNo}는 이미 공개되었습니다.` });
      return;
    }
    setDrawMessage({ tone: "pending", text: `${typeLabel} 카드 #${deckNo} 공개 중` });
    const saved = await onDrawNumber(deckNo);
    setDrawMessage(saved
      ? { tone: "success", text: `${typeLabel} 카드 #${deckNo}를 공개했습니다.` }
      : { tone: "error", text: `${typeLabel} 카드 #${deckNo}를 공개하지 못했습니다.` });
    if (saved) setRequestedDeckNo("");
  }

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
        {canDraw ? (
          <div className="mt-3 border-t border-slate-200 pt-3">
            <label className="text-[11px] font-bold text-slate-600" htmlFor="requested-deck-no">카드 번호 지정 공개</label>
            <div className="mt-1 flex gap-1">
              <input id="requested-deck-no" type="number" min={1} max={249} value={requestedDeckNo} onChange={(event) => { setRequestedDeckNo(event.target.value); setDrawMessage(undefined); }} onKeyDown={(event) => { if (event.key === "Enter") void drawRequestedCard(); }} className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1.5 text-[12px]" placeholder="예: 85" />
              <button type="button" onClick={() => void drawRequestedCard()} disabled={!requestedDeckNo || drawMessage?.tone === "pending"} title="입력한 카드 번호 공개" className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-1.5 text-[11px] font-bold text-white disabled:bg-slate-300"><Hash size={12} /> 공개</button>
            </div>
            {drawMessage ? <p className={`mt-1 text-[10px] leading-4 ${drawMessage.tone === "error" ? "text-red-700" : drawMessage.tone === "success" ? "text-emerald-700" : "text-slate-500"}`}>{drawMessage.text}</p> : null}
          </div>
        ) : null}
        {upcoming ? <p className="mt-2 text-[11px] text-slate-500">{deckMode === "shuffled-households" ? "세대 묶음 무작위 순서가 준비되었습니다." : `다음 deckNo: ${upcoming.deckNo}`}</p> : <p className="mt-2 text-[11px] text-slate-500">모든 카드가 공개되었습니다.</p>}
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
            <EventCardView card={current} onCreateLedger={canCreateComplaint ? () => onCreateComplaint(current.deckNo) : undefined} ledgerStarted={complaintDeckNos.includes(current.deckNo)} onBeginPlacement={canCreateComplaint ? onBeginEventPlacement : undefined} />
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
