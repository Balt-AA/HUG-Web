import { Plus, Trash2 } from "lucide-react";
import type { EvacueePersonCard, EvacueeRegistrationEntry, Household, MapSpace } from "@/domain/types";

export function EvacueeLedger({
  households,
  evacuees,
  revealedDeckNos,
  registrations,
  mapSpaces,
  onAdd,
  onUpdate,
  onDelete
}: {
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  registrations: EvacueeRegistrationEntry[];
  mapSpaces: MapSpace[];
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<EvacueeRegistrationEntry>) => void;
  onDelete: (id: string) => void;
}) {
  const spaceLabel = (spaceId?: string) => mapSpaces.find((space) => space.id === spaceId)?.label ?? "";
  const revealed = new Set(revealedDeckNos);
  const completedHouseholds = households.filter(
    (household) => household.memberDeckNos.length > 0 && household.memberDeckNos.every((deckNo) => revealed.has(deckNo))
  );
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
              className={(() => {
                const status = evacuees.find((card) => card.householdNo === household.householdNo)?.residenceStatus;
                return status === "destroyed" ? "bg-rose-50" : status === "half_damaged" ? "bg-amber-50" : status === "partial_damaged" ? "bg-sky-50" : "bg-white";
              })()}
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
          같은 세대의 이재민 카드가 모두 공개되면 이 표에 세대가 표시되고, 세대 행을 지도 공간으로 드래그해 배치할 수 있습니다.
        </p>
      ) : null}
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold">이재민 등록 현황</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">카드 내용을 확인한 뒤 각 항목을 직접 작성합니다.</p>
        </div>
        <button onClick={onAdd} className="inline-flex items-center gap-1 rounded-md bg-ink px-3 py-2 text-[11px] font-bold text-white"><Plus size={13} /> 빈 행 추가</button>
      </div>
      <table className="w-full min-w-[1120px] border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["연번", "카드번호", "세대", "성명/식별명", "연령", "성별", "연락처", "주소", "대피 사유", "담당부서", "특이사항", "배치", "삭제"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {registrations.map((entry, index) => {
            const card = evacuees.find((item) => item.deckNo === entry.deckNo);
            const household = households.find((item) => item.householdNo === entry.householdNo);
            return (
            <tr key={entry.id} className="odd:bg-white even:bg-slate-50">
              <td className="border border-slate-200 p-1.5">{index + 1}</td>
              <td className="border border-slate-200 p-1"><input type="number" className="w-16 rounded border border-slate-200 p-1" value={entry.deckNo ?? ""} onChange={(event) => onUpdate(entry.id, { deckNo: event.target.value ? Number(event.target.value) : undefined })} /></td>
              <td className="border border-slate-200 p-1"><input type="number" className="w-14 rounded border border-slate-200 p-1" value={entry.householdNo ?? ""} onChange={(event) => onUpdate(entry.id, { householdNo: event.target.value ? Number(event.target.value) : undefined })} /></td>
              <td className="border border-slate-200 p-1"><input className="w-28 rounded border border-slate-200 p-1" value={entry.personLabel} onChange={(event) => onUpdate(entry.id, { personLabel: event.target.value })} /></td>
              <td className="border border-slate-200 p-1"><input type="number" className="w-14 rounded border border-slate-200 p-1" value={entry.age ?? ""} onChange={(event) => onUpdate(entry.id, { age: event.target.value ? Number(event.target.value) : undefined })} /></td>
              <td className="border border-slate-200 p-1"><select className="w-16 rounded border border-slate-200 p-1" value={entry.sex ?? ""} onChange={(event) => onUpdate(entry.id, { sex: (event.target.value || undefined) as EvacueeRegistrationEntry["sex"] })}><option value="">선택</option><option>남</option><option>여</option><option>기타</option><option>미상</option></select></td>
              <td className="border border-slate-200 p-1"><input className="w-24 rounded border border-slate-200 p-1" value={entry.contact} onChange={(event) => onUpdate(entry.id, { contact: event.target.value })} /></td>
              <td className="border border-slate-200 p-1"><input className="w-28 rounded border border-slate-200 p-1" value={entry.address} onChange={(event) => onUpdate(entry.id, { address: event.target.value })} /></td>
              <td className="border border-slate-200 p-1"><input className="w-28 rounded border border-slate-200 p-1" value={entry.evacuationReason} onChange={(event) => onUpdate(entry.id, { evacuationReason: event.target.value })} /></td>
              <td className="border border-slate-200 p-1"><input className="w-24 rounded border border-slate-200 p-1" value={entry.assignee} onChange={(event) => onUpdate(entry.id, { assignee: event.target.value })} /></td>
              <td className="border border-slate-200 p-1"><input className="w-36 rounded border border-slate-200 p-1" value={entry.specialNotes} onChange={(event) => onUpdate(entry.id, { specialNotes: event.target.value })} placeholder={card?.vulnerabilityTags.length ? "카드의 특이사항 확인" : "직접 입력"} /></td>
              <td className="border border-slate-200 p-1.5">{spaceLabel(household?.placedSpaceId)}</td>
              <td className="border border-slate-200 p-1.5"><button onClick={() => onDelete(entry.id)} title="등록행 삭제" className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /></button></td>
            </tr>
          )})}
        </tbody>
      </table>
      {!registrations.length ? <p className="rounded border border-dashed border-slate-300 p-3 text-[12px] text-slate-500">공개된 카드에서 수기 등록행을 추가하거나 빈 행을 만들어 직접 작성하세요.</p> : null}
    </div>
  );
}
