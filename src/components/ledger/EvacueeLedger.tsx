"use client";

import { ChevronDown, ChevronUp, Plus, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { EvacueePersonCard, EvacueeRegistrationEntry, Household, MapSpace } from "@/domain/types";
import { useRowDraft, type RowSaveStatus } from "./useRowDraft";

export function EvacueeLedger({
  households,
  evacuees,
  revealedDeckNos,
  registrations,
  mapSpaces,
  focusEntryId,
  onFocusHandled,
  onAdd,
  onUpdate,
  onDelete
}: {
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  registrations: EvacueeRegistrationEntry[];
  mapSpaces: MapSpace[];
  focusEntryId?: string;
  onFocusHandled?: () => void;
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<EvacueeRegistrationEntry>) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const spaceLabel = (spaceId?: string) => mapSpaces.find((space) => space.id === spaceId)?.label ?? "";
  const revealed = new Set(revealedDeckNos);
  const completedHouseholds = households.filter(
    (household) => household.memberDeckNos.length > 0 && household.memberDeckNos.every((deckNo) => revealed.has(deckNo))
  );
  const revealedEvacuees = evacuees.filter((card) => revealed.has(card.deckNo));
  const assignedDeckNos = new Set(registrations.flatMap((entry) => entry.deckNo ? [entry.deckNo] : []));

  return (
    <div className="thin-scrollbar h-full overflow-auto">
      <h3 className="mb-2 text-[13px] font-bold">세대 단위 요약표</h3>
      <table className="mb-4 w-full border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["연번", "세대주", "세대원", "비고", "배치", "상태", "카드번호"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {completedHouseholds.map((household) => (
            <tr
              key={household.householdNo}
              draggable
              onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "household", targetId: String(household.householdNo) }))}
              className={residenceRowClass(evacuees.find((card) => card.householdNo === household.householdNo)?.residenceStatus)}
            >
              <td className="border border-slate-200 p-1.5">{household.householdNo}</td>
              <td className="border border-slate-200 p-1.5 font-semibold">{household.householdHeadText}</td>
              <td className="border border-slate-200 p-1.5 text-center">{household.memberCount}</td>
              <td className="border border-slate-200 p-1.5">{household.specialNotes}</td>
              <td className="border border-slate-200 p-1.5">{spaceLabel(household.placedSpaceId)}</td>
              <td className="border border-slate-200 p-1.5">{household.registrationStatus}</td>
              <td className="border border-slate-200 p-1.5">{household.memberDeckNos.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!completedHouseholds.length ? (
        <p className="mb-4 rounded-md border border-dashed border-slate-300 bg-slate-50 p-3 text-[12px] leading-5 text-slate-500">
          같은 세대의 카드가 모두 공개되면 이 표와 각 지도의 배치 대기 목록에 표시됩니다.
        </p>
      ) : null}
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold">이재민 등록 현황</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">입력 내용은 행 저장을 누를 때 한 번만 공유됩니다.</p>
        </div>
        <button onClick={onAdd} className="inline-flex items-center gap-1 rounded-md bg-ink px-3 py-2 text-[11px] font-bold text-white"><Plus size={13} /> 빈 행 추가</button>
      </div>
      <table className="w-full min-w-[1060px] border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["연번", "카드번호", "세대", "성명/식별명", "연령", "성별", "대피 사유", "담당부서", "특이사항", "배치", "선택 상세", "저장", "삭제"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {registrations.map((entry, index) => (
            <RegistrationRow
              key={entry.id}
              entry={entry}
              index={index}
              cards={revealedEvacuees}
              assignedDeckNos={assignedDeckNos}
              households={households}
              mapSpaces={mapSpaces}
              focused={entry.id === focusEntryId}
              onFocusHandled={onFocusHandled}
              onSave={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
      {!registrations.length ? <p className="rounded border border-dashed border-slate-300 p-3 text-[12px] text-slate-500">공개된 카드에서 등록행을 추가하거나 빈 행을 만들어 직접 작성하세요.</p> : null}
    </div>
  );
}

function RegistrationRow({
  entry,
  index,
  cards,
  assignedDeckNos,
  households,
  mapSpaces,
  focused,
  onFocusHandled,
  onSave,
  onDelete
}: {
  entry: EvacueeRegistrationEntry;
  index: number;
  cards: EvacueePersonCard[];
  assignedDeckNos: Set<number>;
  households: Household[];
  mapSpaces: MapSpace[];
  focused: boolean;
  onFocusHandled?: () => void;
  onSave: (id: string, patch: Partial<EvacueeRegistrationEntry>) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const editor = useRowDraft(entry);
  const [showDetails, setShowDetails] = useState(false);
  const firstInputRef = useRef<HTMLSelectElement>(null);
  const card = cards.find((item) => item.deckNo === editor.draft.deckNo);
  const household = households.find((item) => item.householdNo === editor.draft.householdNo);
  const cardOptions = useMemo(() => cards.filter((item) => item.deckNo === entry.deckNo || !assignedDeckNos.has(item.deckNo)), [assignedDeckNos, cards, entry.deckNo]);

  useEffect(() => {
    if (!focused) return;
    firstInputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    const focusTimer = window.setTimeout(() => firstInputRef.current?.focus(), 250);
    const highlightTimer = window.setTimeout(() => onFocusHandled?.(), 1_600);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(highlightTimer);
    };
  }, [focused, onFocusHandled]);

  async function saveMine() {
    await editor.save((value) => {
      const { id: _id, createdAt: _createdAt, ...patch } = value;
      return onSave(entry.id, patch);
    });
  }

  return (
    <Fragment>
      <tr className={`${index % 2 ? "bg-slate-50" : "bg-white"} ${focused ? "outline outline-2 outline-tealops" : ""}`}>
        <td className="border border-slate-200 p-1.5">{index + 1}</td>
        <td className="border border-slate-200 p-1">
          <select
            ref={firstInputRef}
            className="w-24 rounded border border-slate-200 p-1"
            value={editor.draft.deckNo ?? ""}
            onChange={(event) => {
              const deckNo = event.target.value ? Number(event.target.value) : undefined;
              const selected = cards.find((item) => item.deckNo === deckNo);
              editor.update({ deckNo, householdNo: selected?.householdNo });
            }}
          >
            <option value="">선택</option>
            {cardOptions.map((item) => <option key={item.deckNo} value={item.deckNo}>#{item.deckNo} {item.personLabel}</option>)}
          </select>
        </td>
        <td className="border border-slate-200 p-1.5 text-center">{editor.draft.householdNo ?? "-"}</td>
        <td className="border border-slate-200 p-1"><input className="w-28 rounded border border-slate-200 p-1" value={editor.draft.personLabel} onChange={(event) => editor.update({ personLabel: event.target.value })} /></td>
        <td className="border border-slate-200 p-1"><input type="number" className="w-14 rounded border border-slate-200 p-1" value={editor.draft.age ?? ""} onChange={(event) => editor.update({ age: event.target.value ? Number(event.target.value) : undefined })} /></td>
        <td className="border border-slate-200 p-1"><select className="w-16 rounded border border-slate-200 p-1" value={editor.draft.sex ?? ""} onChange={(event) => editor.update({ sex: (event.target.value || undefined) as EvacueeRegistrationEntry["sex"] })}><option value="">선택</option><option>남</option><option>여</option><option>기타</option><option>미상</option></select></td>
        <td className="border border-slate-200 p-1"><input className="w-28 rounded border border-slate-200 p-1" value={editor.draft.evacuationReason} onChange={(event) => editor.update({ evacuationReason: event.target.value })} /></td>
        <td className="border border-slate-200 p-1"><input className="w-24 rounded border border-slate-200 p-1" value={editor.draft.assignee} onChange={(event) => editor.update({ assignee: event.target.value })} /></td>
        <td className="border border-slate-200 p-1"><input className="w-36 rounded border border-slate-200 p-1" value={editor.draft.specialNotes} onChange={(event) => editor.update({ specialNotes: event.target.value })} placeholder={card?.vulnerabilityTags.length ? "카드의 특이사항 확인" : "직접 입력"} /></td>
        <td className="border border-slate-200 p-1.5">{mapSpaces.find((space) => space.id === household?.placedSpaceId)?.label ?? ""}</td>
        <td className="border border-slate-200 p-1.5"><button type="button" onClick={() => setShowDetails((value) => !value)} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-bold text-slate-600">{showDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />} 상세</button></td>
        <td className="border border-slate-200 p-1.5">
          <button type="button" onClick={() => void saveMine()} disabled={!editor.dirty || editor.status === "saving"} title="이 행 저장" className="inline-flex items-center gap-1 rounded bg-tealops px-2 py-1 font-bold text-white disabled:bg-slate-300"><Save size={12} /> 저장</button>
          <SaveStatus status={editor.status} />
        </td>
        <td className="border border-slate-200 p-1.5"><button onClick={() => onDelete(entry.id)} title="등록행 삭제" className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /></button></td>
      </tr>
      {showDetails ? (
        <tr className={index % 2 ? "bg-slate-50" : "bg-white"}>
          <td colSpan={13} className="border border-slate-200 p-2">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[11px] font-bold text-slate-600">연락처(선택)<input className="mt-1 block w-48 rounded border border-slate-200 p-1.5 font-normal" value={editor.draft.contact} onChange={(event) => editor.update({ contact: event.target.value })} /></label>
              <label className="text-[11px] font-bold text-slate-600">주소(선택)<input className="mt-1 block w-72 rounded border border-slate-200 p-1.5 font-normal" value={editor.draft.address} onChange={(event) => editor.update({ address: event.target.value })} /></label>
            </div>
          </td>
        </tr>
      ) : null}
      {editor.status === "conflict" ? (
        <tr className="bg-amber-50">
          <td colSpan={13} className="border border-amber-300 p-2 text-[11px] text-amber-900">
            <span className="font-bold">다른 사용자가 이 행을 변경했습니다.</span>
            <button type="button" onClick={editor.loadRemote} className="ml-3 inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-1 font-bold"><RefreshCw size={11} /> 원격 내용 불러오기</button>
            <button type="button" onClick={() => void saveMine()} className="ml-1 inline-flex items-center gap-1 rounded bg-amber-800 px-2 py-1 font-bold text-white"><Upload size={11} /> 내 내용 저장</button>
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}

function SaveStatus({ status }: { status: RowSaveStatus }) {
  const label = status === "saving" ? "저장 중" : status === "saved" ? "저장 완료" : status === "error" ? "저장 실패" : status === "conflict" ? "충돌" : status === "dirty" ? "미저장" : "";
  if (!label) return null;
  return <span className={`mt-1 block whitespace-nowrap text-[9px] ${status === "error" || status === "conflict" ? "text-red-700" : status === "saved" ? "text-emerald-700" : "text-slate-500"}`}>{label}</span>;
}

function residenceRowClass(status?: EvacueePersonCard["residenceStatus"]) {
  return status === "destroyed" ? "bg-rose-50" : status === "half_damaged" ? "bg-amber-50" : status === "partial_damaged" ? "bg-sky-50" : "bg-white";
}
