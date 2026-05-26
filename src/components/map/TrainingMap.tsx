import { MapPinned, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { countPersonsInSpace, getSpaceCapacity } from "@/domain/ruleEngine";
import type { EvacueePersonCard, Floor, Household, MapSpace as MapSpaceType, Placement, ResourcePlacement } from "@/domain/types";
import { defaultRules } from "@/data/defaultRules";
import { MapSpace } from "./MapSpace";

const tabs: Array<{ id: Floor | "ALL"; label: string }> = [
  { id: "1F", label: "학교 1층" },
  { id: "2F", label: "학교 2층" },
  { id: "3F", label: "학교 3층" },
  { id: "OUTDOOR", label: "운동장·체육관" },
  { id: "ALL", label: "전체 현황" }
];

export function TrainingMap({
  mapSpaces,
  placements,
  households,
  evacuees,
  resources,
  areaStandard,
  onPlace,
  onAddResource
}: {
  mapSpaces: MapSpaceType[];
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  resources: ResourcePlacement[];
  areaStandard: "initial" | "recovery";
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string) => void;
  onAddResource: (resourceType: ResourcePlacement["resourceType"], spaceId: string) => void;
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
                onSelect={() => setSelectedSpaceId(space.id)}
              />
            ))}
          </div>
          <aside className="min-h-0 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3">
            <h3 className="text-[13px] font-bold">선택 공간</h3>
            {selectedSpace ? (
              <div className="mt-2 space-y-3 text-[12px]">
                <p className="font-bold text-[15px]">{selectedSpace.label}</p>
                <p>수면 가능: {selectedSpace.allowSleeping ? "가능" : "금지"}</p>
                <p>수용 기준: {getSpaceCapacity(selectedSpace, areaStandard)}명</p>
                <div>
                  <p className="mb-1 font-bold">자원 배치</p>
                  <div className="grid grid-cols-2 gap-1">
                    {defaultRules.resourceTypes.map((resource) => (
                      <button
                        key={resource}
                        onClick={() => onAddResource(resource, selectedSpace.id)}
                        className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] hover:border-tealops"
                      >
                        <Plus size={12} /> {resource}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold">배치 목록</p>
                  {placements.filter((placement) => placement.spaceId === selectedSpace.id).map((placement) => (
                    <p key={placement.id} className="rounded bg-white p-1">
                      {placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-[12px] leading-5 text-slate-500">공간을 클릭하면 상세와 자원 배치 버튼이 표시됩니다.</p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
