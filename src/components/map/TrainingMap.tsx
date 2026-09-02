import { MapPinned } from "lucide-react";
import { useMemo, useState } from "react";
import { countPersonsInSpace, getSpaceCapacity } from "@/domain/ruleEngine";
import type { EvacueePersonCard, Floor, Household, MapSpace as MapSpaceType, Placement, ResourcePlacement, ResourceType } from "@/domain/types";
import { HouseholdPlacementQueue } from "./HouseholdPlacementQueue";
import { MapSpace } from "./MapSpace";
import { ResourcePalette } from "./ResourcePalette";

const tabs: Array<{ id: Floor | "ALL"; label: string }> = [
  { id: "1F", label: "학교 1층" },
  { id: "2F", label: "학교 2층" },
  { id: "3F", label: "학교 3층" }
];

export function TrainingMap({
  mapSpaces,
  placements,
  households,
  evacuees,
  resources,
  revealedDeckNos,
  areaStandard,
  selectedHouseholdId,
  canPlaceHouseholds,
  pendingResource,
  onPlace,
  onSelectHousehold,
  onSelectResource,
  onPlacePendingResource,
  onRemovePlacement,
  onRemoveResource
}: {
  mapSpaces: MapSpaceType[];
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  resources: ResourcePlacement[];
  revealedDeckNos: number[];
  areaStandard: "initial" | "recovery";
  selectedHouseholdId?: string;
  canPlaceHouseholds: boolean;
  pendingResource?: { resourceType: ResourceType; sourceEventDeckNo?: number };
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string) => void;
  onSelectHousehold: (householdId?: string) => void;
  onSelectResource: (resourceType?: ResourceType) => void;
  onPlacePendingResource: (spaceId: string) => void;
  onRemovePlacement: (id: string) => void;
  onRemoveResource: (id: string) => void;
}) {
  const [tab, setTab] = useState<Floor | "ALL">("1F");
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | undefined>();
  const selectedSpace = mapSpaces.find((space) => space.id === selectedSpaceId);
  const visibleSpaces = useMemo(
    () => mapSpaces.filter((space) => (tab === "ALL" ? true : tab === "OUTDOOR" ? ["OUTDOOR", "GYM"].includes(space.floor) : space.floor === tab)),
    [mapSpaces, tab]
  );

  return (
    <section className="flex min-h-0 flex-col rounded-md border border-slate-200 bg-white shadow-panel">
      <div className="flex items-center justify-between border-b border-slate-200 p-3">
        <h2 className="flex items-center gap-2 text-[15px] font-bold">
          <MapPinned size={16} /> 인터랙티브 지도
        </h2>
        <div className="flex rounded-md border border-slate-200 p-0.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded px-2 py-1 text-[12px] font-semibold ${tab === item.id ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {tab === "ALL" ? (
        <div className="thin-scrollbar min-h-0 flex-1 overflow-auto p-3">
          <table className="w-full border-collapse text-[12px]">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="border border-slate-200 p-2 text-left">공간</th>
                <th className="border border-slate-200 p-2">층</th>
                <th className="border border-slate-200 p-2">현재/수용</th>
                <th className="border border-slate-200 p-2">자원</th>
              </tr>
            </thead>
            <tbody>
              {mapSpaces.map((space) => {
                const persons = countPersonsInSpace(space.id, placements, households, evacuees);
                const capacity = getSpaceCapacity(space, areaStandard);
                return (
                  <tr key={space.id} className={persons > capacity && capacity > 0 ? "bg-red-50" : ""}>
                    <td className="border border-slate-200 p-2 font-semibold">{space.label}</td>
                    <td className="border border-slate-200 p-2 text-center">{space.floor}</td>
                    <td className="border border-slate-200 p-2 text-center">{persons}/{capacity || "-"}</td>
                    <td className="border border-slate-200 p-2">{resources.filter((item) => item.spaceId === space.id).map((item) => item.resourceType).join(", ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 xl:grid-cols-[1fr_240px]">
          <div className="relative min-h-[560px] rounded-md border border-slate-200 bg-[linear-gradient(90deg,#eef3f4_1px,transparent_1px),linear-gradient(#eef3f4_1px,transparent_1px)] bg-[size:24px_24px]">
            {visibleSpaces.map((space) => (
              <MapSpace
                key={space.id}
                space={space}
                placements={placements}
                households={households}
                evacuees={evacuees}
                resources={resources}
                areaStandard={areaStandard}
                selected={selectedSpaceId === space.id}
                onDropTarget={onPlace}
                onSelect={() => {
                  setSelectedSpaceId(space.id);
                  if (selectedHouseholdId) onPlace("household", selectedHouseholdId, space.id);
                  else if (pendingResource) onPlacePendingResource(space.id);
                }}
              />
            ))}
          </div>
          <aside className="min-h-0 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3">
            <HouseholdPlacementQueue households={households} evacuees={evacuees} revealedDeckNos={revealedDeckNos} placements={placements} mapSpaces={mapSpaces} enabled={canPlaceHouseholds} selectedHouseholdId={selectedHouseholdId} onSelectHousehold={onSelectHousehold} />
            {pendingResource ? <p className="my-3 rounded border border-teal-300 bg-teal-50 p-2 text-[10px] font-bold leading-4 text-teal-900">{pendingResource.resourceType} 배치 중 · 원하는 학교 공간을 클릭하세요.</p> : null}
            <h3 className="mt-3 text-[13px] font-bold">선택 공간</h3>
            <div className="mt-2 space-y-3 text-[12px]">
              {selectedSpace ? (
                <>
                <p className="font-bold text-[15px]">{selectedSpace.label}</p>
                <p>수면 가능: {selectedSpace.allowSleeping ? "가능" : "금지"}</p>
                <p>수용 기준: {getSpaceCapacity(selectedSpace, areaStandard)}명</p>
                <div>
                  <p className="mb-1 font-bold">배치 목록</p>
                  {placements.filter((placement) => placement.spaceId === selectedSpace.id).map((placement) => (
                    <p key={placement.id} className="flex items-center justify-between gap-2 rounded bg-white p-1">
                      <span>{placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}</span>
                      <button type="button" title="배치 취소" onClick={() => onRemovePlacement(placement.id)} className="rounded border border-red-200 px-1.5 text-[10px] font-bold text-red-600 hover:bg-red-50">취소</button>
                    </p>
                  ))}
                  {!placements.some((placement) => placement.spaceId === selectedSpace.id) ? <p className="text-slate-400">배치된 카드가 없습니다.</p> : null}
                </div>
                <div>
                  <p className="mb-1 font-bold">설치 자원</p>
                  {resources.filter((resource) => resource.spaceId === selectedSpace.id).map((resource) => (
                    <p key={resource.id} className="flex items-center justify-between gap-2 rounded bg-white p-1">
                      <span>{resource.resourceType}</span>
                      <button type="button" title="자원 배치 취소" onClick={() => onRemoveResource(resource.id)} className="rounded border border-red-200 px-1.5 text-[10px] font-bold text-red-600 hover:bg-red-50">취소</button>
                    </p>
                  ))}
                  {!resources.some((resource) => resource.spaceId === selectedSpace.id) ? <p className="text-slate-400">설치된 자원이 없습니다.</p> : null}
                </div>
                </>
              ) : <p className="text-[12px] leading-5 text-slate-500">공간을 클릭하면 수용정보와 배치목록이 표시됩니다.</p>}
              <div className="border-t border-slate-200 pt-3">
                <p className="mb-1 font-bold">자원 목록</p>
                <p className="mb-2 text-[10px] leading-4 text-slate-500">아래 자원을 원하는 교실·보건실·사무공간으로 드래그하세요.</p>
                <ResourcePalette selectedResourceType={pendingResource?.resourceType} onSelectResource={onSelectResource} />
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
