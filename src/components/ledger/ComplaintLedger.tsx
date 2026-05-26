import type { ComplaintLog, MapSpace } from "@/domain/types";

export function ComplaintLedger({
  complaints,
  mapSpaces,
  onUpdate
}: {
  complaints: ComplaintLog[];
  mapSpaces: MapSpace[];
  onUpdate: (id: string, patch: Partial<ComplaintLog>) => void;
}) {
  return (
    <div className="thin-scrollbar h-full overflow-auto">
      <table className="w-full min-w-[780px] border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["접수일자", "접수시각", "번호", "접수 내용", "처리 담당", "처리결과", "상태", "위치", "메모"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {complaints.map((log) => {
            const date = new Date(log.receivedAt);
            return (
              <tr key={log.id} className="odd:bg-white even:bg-slate-50">
                <td className="border border-slate-200 p-1.5">{date.toLocaleDateString("ko-KR")}</td>
                <td className="border border-slate-200 p-1.5">{date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</td>
                <td className="border border-slate-200 p-1.5">{log.eventDeckNo}</td>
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
              </tr>
            );
          })}
        </tbody>
      </table>
      {!complaints.length ? <p className="rounded border border-dashed border-slate-300 p-3 text-[12px] text-slate-500">이벤트 카드가 공개되면 자동으로 행이 생성됩니다.</p> : null}
    </div>
  );
}
