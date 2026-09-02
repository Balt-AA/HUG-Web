"use client";

import { GripVertical, MapPin, Users } from "lucide-react";
import type { CustomGymZone, EvacueePersonCard, Household, MapSpace, Placement } from "@/domain/types";

const statusStyle = {
  destroyed: { label: "완파", className: "border-rose-300 bg-rose-50" },
  half_damaged: { label: "반파", className: "border-amber-300 bg-amber-50" },
  partial_damaged: { label: "부분파손", className: "border-sky-300 bg-sky-50" },
  temporary: { label: "일시대피", className: "border-slate-300 bg-white" }
} as const;

export function HouseholdPlacementQueue({
  households,
  evacuees,
  revealedDeckNos,
  placements,
  mapSpaces,
  gymZones = [],
  enabled = true,
  selectedHouseholdId,
  onSelectHousehold
}: {
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  placements: Placement[];
  mapSpaces: MapSpace[];
  gymZones?: CustomGymZone[];
  enabled?: boolean;
  selectedHouseholdId?: string;
  onSelectHousehold: (householdId?: string) => void;
}) {
  const revealed = new Set(revealedDeckNos);
  const ready = households.filter((household) => household.memberDeckNos.length > 0 && household.memberDeckNos.every((deckNo) => revealed.has(deckNo)));

  return (
    <section className="border-b border-slate-200 pb-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 text-[12px] font-bold"><Users size={13} /> 배치 대기 목록</h3>
        <span className="text-[10px] text-slate-500">{ready.length}세대</span>
      </div>
      <p className="mt-1 text-[10px] leading-4 text-slate-500">{enabled ? "세대를 드래그하거나 선택한 뒤 지도 공간을 클릭하세요. 배치 후에도 다시 옮길 수 있습니다." : "세대 공간배치 담당자만 이 목록에서 배치할 수 있습니다."}</p>
      <div className="thin-scrollbar mt-2 max-h-52 space-y-1 overflow-auto pr-1">
        {ready.map((household) => {
          const placement = placements.find((item) => item.targetType === "household" && item.targetId === String(household.householdNo));
          const card = evacuees.find((item) => item.householdNo === household.householdNo);
          const style = statusStyle[card?.residenceStatus ?? "temporary"];
          const location = placement?.zoneId
            ? gymZones.find((zone) => zone.id === placement.zoneId)?.label ?? "체육관 배치구역"
            : mapSpaces.find((space) => space.id === placement?.spaceId)?.label;
          const selected = selectedHouseholdId === String(household.householdNo);
          return (
            <button
              type="button"
              key={household.householdNo}
              draggable={enabled}
              disabled={!enabled}
              onDragStart={(event) => { if (enabled) event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "household", targetId: String(household.householdNo) })); }}
              onClick={() => onSelectHousehold(selected ? undefined : String(household.householdNo))}
              className={`flex w-full items-start gap-1.5 rounded border p-2 text-left ${style.className} ${selected ? "ring-2 ring-tealops" : enabled ? "hover:border-slate-500" : "cursor-not-allowed opacity-60"}`}
              title={`${household.householdNo}세대 선택 또는 드래그`}
            >
              <GripVertical size={13} className="mt-0.5 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-bold">{household.householdNo}세대 · {household.householdHeadText}</span>
                <span className="mt-0.5 block text-[9px] text-slate-600">{style.label} · {household.memberCount}명 · {(household.memberCount * 2.6).toFixed(1)}㎡</span>
                <span className={`mt-1 flex items-center gap-1 truncate text-[9px] ${location ? "font-semibold text-teal-800" : "text-slate-400"}`}><MapPin size={9} /> {location ?? "미배치"}</span>
              </span>
            </button>
          );
        })}
        {!ready.length ? <p className="rounded border border-dashed border-slate-300 bg-white p-2 text-[10px] leading-4 text-slate-500">같은 세대의 카드가 모두 공개되면 여기에 나타납니다.</p> : null}
      </div>
    </section>
  );
}
