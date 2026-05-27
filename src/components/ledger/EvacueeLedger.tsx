import type { EvacueePersonCard, Household, MapSpace } from "@/domain/types";

export function EvacueeLedger({
  households,
  evacuees,
  revealedDeckNos,
  registeredDeckNos,
  mapSpaces
}: {
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  registeredDeckNos: number[];
  mapSpaces: MapSpace[];
}) {
  const spaceLabel = (spaceId?: string) => mapSpaces.find((space) => space.id === spaceId)?.label ?? "";
  const registered = evacuees.filter((card) => registeredDeckNos.includes(card.deckNo));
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
              className="odd:bg-white even:bg-slate-50"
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
      <h3 className="mb-2 text-[13px] font-bold">개인 단위 상세표</h3>
      <table className="w-full border-collapse text-[11px]">
        <thead className="table-sticky bg-slate-100 text-slate-600">
          <tr>
            {["연번", "카드번호", "세대", "성명/식별명", "연령", "성별", "구조약자", "세대주", "대피 사유", "담당부서", "특이사항", "배치"].map((head) => (
              <th key={head} className="border border-slate-200 p-1.5 text-left">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {registered.map((card, index) => (
            <tr key={card.deckNo} className="odd:bg-white even:bg-slate-50">
              <td className="border border-slate-200 p-1.5">{index + 1}</td>
              <td className="border border-slate-200 p-1.5">{card.deckNo}</td>
              <td className="border border-slate-200 p-1.5">{card.householdNo}</td>
              <td className="border border-slate-200 p-1.5 font-semibold">{card.personLabel}</td>
              <td className="border border-slate-200 p-1.5">{card.age ?? ""}</td>
              <td className="border border-slate-200 p-1.5">{card.sex ?? ""}</td>
              <td className="border border-slate-200 p-1.5">{card.vulnerabilityTags.join(", ")}</td>
              <td className="border border-slate-200 p-1.5">{card.isHouseholdHead ? "Y" : ""}</td>
              <td className="border border-slate-200 p-1.5">재난 대피</td>
              <td className="border border-slate-200 p-1.5">운영지원</td>
              <td className="border border-slate-200 p-1.5">{card.specialNotes}</td>
              <td className="border border-slate-200 p-1.5">{spaceLabel(households.find((item) => item.householdNo === card.householdNo)?.placedSpaceId)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
