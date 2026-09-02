"use client";

import { Plus, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef } from "react";
import type { ComplaintLog, EventCard, MapSpace } from "@/domain/types";
import { useRowDraft, type RowSaveStatus } from "./useRowDraft";

export function ComplaintLedger({
  complaints,
  events,
  revealedDeckNos,
  mapSpaces,
  focusEntryId,
  onFocusHandled,
  onUpdate,
  onAdd,
  onDelete
}: {
  complaints: ComplaintLog[];
  events: EventCard[];
  revealedDeckNos: number[];
  mapSpaces: MapSpace[];
  focusEntryId?: string;
  onFocusHandled?: () => void;
  onUpdate: (id: string, patch: Partial<ComplaintLog>) => Promise<boolean>;
  onAdd: () => void;
  onDelete: (id: string) => void;
}) {
  const revealed = new Set(revealedDeckNos);
  const revealedEvents = events.filter((event) => revealed.has(event.deckNo));
  const assignedEventNos = new Set(complaints.flatMap((log) => log.eventDeckNo ? [log.eventDeckNo] : []));
  return (
    <div className="thin-scrollbar h-full overflow-auto">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold">불편 접수·처리 대장</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">입력 내용은 행 저장을 누를 때 한 번만 공유됩니다.</p>
        </div>
        <button onClick={onAdd} className="inline-flex items-center gap-1 rounded-md bg-ink px-3 py-2 text-[11px] font-bold text-white"><Plus size={13} /> 접수 행 추가</button>
      </div>
      <table className="w-full min-w-[930px] border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["접수일시", "이벤트 번호", "접수 내용", "처리 담당", "처리결과", "상태", "위치", "메모", "연결 자원", "저장", "삭제"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {complaints.map((log, index) => (
            <ComplaintRow
              key={log.id}
              log={log}
              index={index}
              events={revealedEvents}
              assignedEventNos={assignedEventNos}
              mapSpaces={mapSpaces}
              focused={log.id === focusEntryId}
              onFocusHandled={onFocusHandled}
              onSave={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
      {!complaints.length ? <p className="rounded border border-dashed border-slate-300 p-3 text-[12px] text-slate-500">공개된 이벤트 카드를 확인하고 접수 행을 직접 추가하세요.</p> : null}
    </div>
  );
}

function ComplaintRow({ log, index, events, assignedEventNos, mapSpaces, focused, onFocusHandled, onSave, onDelete }: {
  log: ComplaintLog;
  index: number;
  events: EventCard[];
  assignedEventNos: Set<number>;
  mapSpaces: MapSpace[];
  focused: boolean;
  onFocusHandled?: () => void;
  onSave: (id: string, patch: Partial<ComplaintLog>) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const editor = useRowDraft(log);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const eventOptions = useMemo(() => events.filter((event) => event.deckNo === log.eventDeckNo || !assignedEventNos.has(event.deckNo)), [assignedEventNos, events, log.eventDeckNo]);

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
      const { id: _id, ...patch } = value;
      return onSave(log.id, patch);
    });
  }

  return (
    <Fragment>
      <tr className={`${index % 2 ? "bg-slate-50" : "bg-white"} ${focused ? "outline outline-2 outline-tealops" : ""}`}>
        <td className="border border-slate-200 p-1.5"><input ref={firstInputRef} type="datetime-local" className="w-40 rounded border border-slate-200 p-1" value={toDateTimeLocal(editor.draft.receivedAt)} onChange={(event) => { const receivedAt = fromDateTimeLocal(event.target.value); if (receivedAt) editor.update({ receivedAt }); }} /></td>
        <td className="border border-slate-200 p-1.5">
          <select className="w-28 rounded border border-slate-200 p-1" value={editor.draft.eventDeckNo ?? ""} onChange={(event) => editor.update({ eventDeckNo: event.target.value ? Number(event.target.value) : undefined })}>
            <option value="">선택</option>
            {eventOptions.map((event) => <option key={event.deckNo} value={event.deckNo}>#{event.deckNo} {event.category}</option>)}
          </select>
        </td>
        <td className="border border-slate-200 p-1.5"><textarea className="h-16 w-full min-w-40 rounded border border-slate-200 p-1" value={editor.draft.content} onChange={(event) => editor.update({ content: event.target.value })} /></td>
        <td className="border border-slate-200 p-1.5"><input className="w-24 rounded border border-slate-200 p-1" value={editor.draft.assignee ?? ""} onChange={(event) => editor.update({ assignee: event.target.value })} /></td>
        <td className="border border-slate-200 p-1.5"><textarea className="h-16 w-full min-w-40 rounded border border-slate-200 p-1" value={editor.draft.result} onChange={(event) => editor.update({ result: event.target.value })} /></td>
        <td className="border border-slate-200 p-1.5"><select className="rounded border border-slate-200 p-1" value={editor.draft.status} onChange={(event) => editor.update({ status: event.target.value as ComplaintLog["status"] })}>{["접수", "처리중", "완료", "보류"].map((status) => <option key={status}>{status}</option>)}</select></td>
        <td className="border border-slate-200 p-1.5"><select className="w-32 rounded border border-slate-200 p-1" value={editor.draft.relatedSpaceId ?? ""} onChange={(event) => editor.update({ relatedSpaceId: event.target.value || undefined })}><option value="">미지정</option>{mapSpaces.map((space) => <option key={space.id} value={space.id}>{space.label}</option>)}</select></td>
        <td className="border border-slate-200 p-1.5"><input className="w-28 rounded border border-slate-200 p-1" value={editor.draft.note ?? ""} onChange={(event) => editor.update({ note: event.target.value })} /></td>
        <td className="border border-slate-200 p-1.5 text-center">{editor.draft.relatedResourceIds?.length ?? 0}</td>
        <td className="border border-slate-200 p-1.5"><button type="button" onClick={() => void saveMine()} disabled={!editor.dirty || editor.status === "saving"} title="이 행 저장" className="inline-flex items-center gap-1 rounded bg-tealops px-2 py-1 font-bold text-white disabled:bg-slate-300"><Save size={12} /> 저장</button><SaveStatus status={editor.status} /></td>
        <td className="border border-slate-200 p-1.5"><button onClick={() => onDelete(log.id)} title="접수 행 삭제" className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /></button></td>
      </tr>
      {editor.status === "conflict" ? (
        <tr className="bg-amber-50"><td colSpan={11} className="border border-amber-300 p-2 text-[11px] text-amber-900"><span className="font-bold">다른 사용자가 이 행을 변경했습니다.</span><button type="button" onClick={editor.loadRemote} className="ml-3 inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-1 font-bold"><RefreshCw size={11} /> 원격 내용 불러오기</button><button type="button" onClick={() => void saveMine()} className="ml-1 inline-flex items-center gap-1 rounded bg-amber-800 px-2 py-1 font-bold text-white"><Upload size={11} /> 내 내용 저장</button></td></tr>
      ) : null}
    </Fragment>
  );
}

function SaveStatus({ status }: { status: RowSaveStatus }) {
  const label = status === "saving" ? "저장 중" : status === "saved" ? "저장 완료" : status === "error" ? "저장 실패" : status === "conflict" ? "충돌" : status === "dirty" ? "미저장" : "";
  if (!label) return null;
  return <span className={`mt-1 block whitespace-nowrap text-[9px] ${status === "error" || status === "conflict" ? "text-red-700" : status === "saved" ? "text-emerald-700" : "text-slate-500"}`}>{label}</span>;
}

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function fromDateTimeLocal(value: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
