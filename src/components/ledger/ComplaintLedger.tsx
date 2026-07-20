import { Plus, Trash2 } from "lucide-react";
import type { ComplaintLog, MapSpace } from "@/domain/types";

export function ComplaintLedger({
  complaints,
  mapSpaces,
  onUpdate,
  onAdd,
  onDelete
}: {
  complaints: ComplaintLog[];
  mapSpaces: MapSpace[];
  onUpdate: (id: string, patch: Partial<ComplaintLog>) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="thin-scrollbar h-full overflow-auto">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold">불편 접수·처리 대장</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">이벤트 카드 내용을 확인한 뒤 접수·처리 내용을 직접 작성합니다.</p>
        </div>
        <button onClick={onAdd} className="inline-flex items-center gap-1 rounded-md bg-ink px-3 py-2 text-[11px] font-bold text-white"><Plus size={13} /> 접수 행 추가</button>
      </div>
      <table className="w-full min-w-[780px] border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["접수일시", "이벤트 번호", "접수 내용", "처리 담당", "처리결과", "상태", "위치", "메모", "삭제"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {complaints.map((log) => {
            return (
              <tr key={log.id} className="odd:bg-white even:bg-slate-50">
                <td className="border border-slate-200 p-1.5"><input type="datetime-local" className="w-40 rounded border border-slate-200 p-1" value={log.receivedAt.slice(0, 16)} onChange={(event) => onUpdate(log.id, { receivedAt: new Date(event.target.value).toISOString() })} /></td>
                <td className="border border-slate-200 p-1.5"><input type="number" className="w-20 rounded border border-slate-200 p-1" value={log.eventDeckNo ?? ""} onChange={(event) => onUpdate(log.id, { eventDeckNo: event.target.value ? Number(event.target.value) : undefined })} /></td>
                <td className="border border-slate-200 p-1.5">
                  <textarea className="h-14 w-full rounded border border-slate-200 p-1" value={log.content} onChange={(event) => onUpdate(log.id, { content: event.target.value })} />
                </td>
                <td className="border border-slate-200 p-1.5">
                  <input className="w-24 rounded border border-slate-200 p-1" value={log.assignee ?? ""} onChange={(event) => onUpdate(log.id, { assignee: event.target.value })} />
                </td>
                <td className="border border-slate-200 p-1.5">
                  <textarea className="h-14 w-full rounded border border-slate-200 p-1" value={log.result} onChange={(event) => onUpdate(log.id, { result: event.target.value })} />
                </td>
                <td className="border border-slate-200 p-1.5">
                  <select className="rounded border border-slate-200 p-1" value={log.status} onChange={(event) => onUpdate(log.id, { status: event.target.value as ComplaintLog["status"] })}>
                    {["접수", "처리중", "완료", "보류"].map((status) => <option key={status}>{status}</option>)}
                  </select>
                </td>
                <td className="border border-slate-200 p-1.5">
                  <select className="w-28 rounded border border-slate-200 p-1" value={log.relatedSpaceId ?? ""} onChange={(event) => onUpdate(log.id, { relatedSpaceId: event.target.value || undefined })}>
                    <option value="">미지정</option>
                    {mapSpaces.map((space) => <option key={space.id} value={space.id}>{space.label}</option>)}
                  </select>
                </td>
                <td className="border border-slate-200 p-1.5">
                  <input className="w-28 rounded border border-slate-200 p-1" value={log.note ?? ""} onChange={(event) => onUpdate(log.id, { note: event.target.value })} />
                </td>
                <td className="border border-slate-200 p-1.5"><button onClick={() => onDelete(log.id)} title="접수 행 삭제" className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!complaints.length ? <p className="rounded border border-dashed border-slate-300 p-3 text-[12px] text-slate-500">공개된 이벤트 카드를 확인하고 접수 행을 직접 추가하세요.</p> : null}
    </div>
  );
}
