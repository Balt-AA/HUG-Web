"use client";

import { Flag, MapPinned } from "lucide-react";
import { useMemo, useState } from "react";
import { countPersonsInSpace, getSpaceCapacity } from "@/domain/ruleEngine";
import type { EvacueePersonCard, Household, MapSpace as MapSpaceType, Placement, ResourcePlacement } from "@/domain/types";
import { MapSpace } from "./MapSpace";
import { ResourcePalette } from "./ResourcePalette";

export function OutdoorPlanner({
  mapSpaces,
  placements,
  households,
  evacuees,
  resources,
  onPlace,
  onRemovePlacement,
  onRemoveResource
}: {
  mapSpaces: MapSpaceType[];
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  resources: ResourcePlacement[];
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string) => void;
  onRemovePlacement: (id: string) => void;
  onRemoveResource: (id: string) => void;
}) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>();
  const spaces = useMemo(() => mapSpaces.filter((space) => ["OUTDOOR", "GYM"].includes(space.floor)), [mapSpaces]);
  const selected = spaces.find((space) => space.id === selectedSpaceId);

  return (
    <section className="grid h-full min-h-[620px] grid-cols-1 overflow-hidden border border-slate-200 bg-white xl:grid-cols-[minmax(0,1fr)_250px]">
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="flex items-center gap-2 text-[15px] font-bold"><MapPinned size={16} /> 운동장·옥외 도면</h2>
          <span className="text-[11px] text-slate-500">운동장, 체육관, 주차·차량·물자 동선</span>
        </div>
        <div className="min-h-0 flex-1 p-3">
          <div className="relative h-full min-h-[560px] overflow-hidden border-2 border-slate-500 bg-[#e6eee5]">
            <div className="pointer-events-none absolute inset-x-[5%] top-[4%] h-[4%] bg-slate-300" />
            <div className="pointer-events-none absolute left-[6%] top-[4%] flex h-[4%] w-[35%] items-center justify-center text-[9px] font-bold text-slate-700">학교 본관 진입로</div>
            <div className="pointer-events-none absolute left-[7%] top-[14%] h-[34%] w-[35%] rounded-[50%] border-[10px] border-[#c8765c] bg-[#8dbc79] opacity-40" />
            <div className="pointer-events-none absolute bottom-[4%] left-[3%] flex items-center gap-1 text-[10px] font-bold text-emerald-800"><Flag size={12} /> 정문</div>
            {spaces.map((space) => (
              <MapSpace
                key={space.id}
                space={space}
                placements={placements}
                households={households}
                evacuees={evacuees}
                resources={resources}
                areaStandard="initial"
                selected={selectedSpaceId === space.id}
                onDropTarget={onPlace}
                onSelect={() => setSelectedSpaceId(space.id)}
              />
            ))}
          </div>
        </div>
      </div>
      <aside className="thin-scrollbar min-h-0 overflow-auto border-l border-slate-200 bg-slate-50 p-3">
        <h3 className="text-[12px] font-bold">선택 구역</h3>
        {selected ? (
          <div className="mt-2 border-b border-slate-200 pb-3 text-[11px] leading-5">
            <p className="text-[14px] font-bold">{selected.label}</p>
            <p>현재 인원 {countPersonsInSpace(selected.id, placements, households, evacuees)}명</p>
            <p>수용 기준 {getSpaceCapacity(selected, "initial") || "해당 없음"}</p>
            <div className="mt-2">
              <p className="font-bold">배치 목록</p>
              {placements.filter((placement) => placement.spaceId === selected.id).map((placement) => (
                <p key={placement.id} className="mt-1 flex items-center justify-between gap-2 rounded bg-white p-1">
                  <span>{placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}</span>
                  <button type="button" title="배치 취소" onClick={() => onRemovePlacement(placement.id)} className="rounded border border-red-200 px-1.5 text-[10px] font-bold text-red-600 hover:bg-red-50">취소</button>
                </p>
              ))}
            </div>
            <div className="mt-2">
              <p className="font-bold">설치 자원</p>
              {resources.filter((resource) => resource.spaceId === selected.id).map((resource) => (
                <p key={resource.id} className="mt-1 flex items-center justify-between gap-2 rounded bg-white p-1">
                  <span>{resource.resourceType}</span>
                  <button type="button" title="자원 배치 취소" onClick={() => onRemoveResource(resource.id)} className="rounded border border-red-200 px-1.5 text-[10px] font-bold text-red-600 hover:bg-red-50">취소</button>
                </p>
              ))}
            </div>
          </div>
        ) : <p className="mt-2 border-b border-slate-200 pb-3 text-[11px] leading-5 text-slate-500">운동장 구역을 선택하면 배치 현황을 확인할 수 있습니다.</p>}
        <h3 className="mt-3 text-[12px] font-bold">자원 목록</h3>
        <p className="mb-2 mt-1 text-[10px] leading-4 text-slate-500">차량·화장실·물자·외부인 대응 자원을 원하는 옥외 구역으로 드래그하세요.</p>
        <ResourcePalette />
      </aside>
    </section>
  );
}
