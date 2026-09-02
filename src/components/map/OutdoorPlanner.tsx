"use client";

import { Flag, MapPinned, Move, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { countPersonsInSpace, getSpaceCapacity } from "@/domain/ruleEngine";
import { getResourceFootprint } from "@/domain/resources";
import type { EvacueePersonCard, Household, MapSpace, Placement, ResourcePlacement, ResourceType } from "@/domain/types";
import { HouseholdPlacementQueue } from "./HouseholdPlacementQueue";
import { ResourcePalette } from "./ResourcePalette";

interface ResourceDrag {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const kindClass: Record<string, string> = {
  gym: "border-teal-600 bg-teal-100/80",
  parking: "border-sky-500 bg-sky-100/80",
  yard: "border-emerald-500 bg-emerald-50/70",
  storage: "border-indigo-500 bg-indigo-50/80",
  restricted: "border-red-400 bg-red-50/80 text-red-800",
  corridor: "border-slate-500 bg-slate-100/80 text-slate-700",
  resource: "border-violet-500 bg-violet-50/80"
};

export function OutdoorPlanner({
  mapSpaces,
  placements,
  households,
  evacuees,
  revealedDeckNos,
  resources,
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
  mapSpaces: MapSpace[];
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  resources: ResourcePlacement[];
  selectedHouseholdId?: string;
  canPlaceHouseholds: boolean;
  pendingResource?: { resourceType: ResourceType; sourceEventDeckNo?: number };
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string, position?: { x: number; y: number }) => void;
  onSelectHousehold: (householdId?: string) => void;
  onSelectResource: (resourceType?: ResourceType) => void;
  onPlacePendingResource: (spaceId: string, position: { x: number; y: number }) => void;
  onRemovePlacement: (id: string) => void;
  onRemoveResource: (id: string) => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>();
  const [resourceDrag, setResourceDrag] = useState<ResourceDrag>();
  const spaces = useMemo(() => mapSpaces.filter((space) => ["OUTDOOR", "GYM"].includes(space.floor)), [mapSpaces]);
  const spaceIds = new Set(spaces.map((space) => space.id));
  const outdoorResources = resources.filter((resource) => spaceIds.has(resource.spaceId));
  const outdoorPlacements = placements.filter((placement) => spaceIds.has(placement.spaceId));
  const selected = spaces.find((space) => space.id === selectedSpaceId);

  function point(event: { clientX: number; clientY: number }) {
    const rect = boardRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))
    };
  }

  function spaceAt(position: { x: number; y: number }) {
    const containing = spaces
      .filter((space) => position.x >= space.x && position.x <= space.x + space.w && position.y >= space.y && position.y <= space.y + space.h)
      .sort((left, right) => left.w * left.h - right.w * right.h);
    return containing[0] ?? spaces.find((space) => space.id === "out-exterior-front") ?? spaces.find((space) => space.id === "out-yard")!;
  }

  function positionFor(item: { spaceId: string; x?: number; y?: number }, index: number) {
    if (item.x != null && item.y != null) return { x: item.x, y: item.y };
    const space = spaces.find((candidate) => candidate.id === item.spaceId);
    return space
      ? { x: Math.min(98, space.x + space.w / 2 + (index % 3) * 2), y: Math.min(96, space.y + space.h / 2 + Math.floor(index / 3) * 2) }
      : { x: 50, y: 50 };
  }

  function placeDrop(event: React.DragEvent, forcedSpace?: MapSpace) {
    event.preventDefault();
    event.stopPropagation();
    const raw = event.dataTransfer.getData("application/x-webhug-target");
    if (!raw) return;
    const target = JSON.parse(raw) as { targetType: "person" | "household" | "resource"; targetId: string };
    const position = point(event);
    const targetSpace = forcedSpace ?? spaceAt(position);
    onPlace(target.targetType, target.targetId, targetSpace.id, position);
  }

  function beginResourceDrag(event: React.PointerEvent, resource: ResourcePlacement, position: { x: number; y: number }) {
    event.stopPropagation();
    const current = point(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    setResourceDrag({ id: resource.id, x: position.x, y: position.y, dx: position.x - current.x, dy: position.y - current.y });
  }

  function moveResourceDrag(event: React.PointerEvent) {
    if (!resourceDrag) return;
    const current = point(event);
    setResourceDrag((drag) => drag ? { ...drag, x: Math.max(0, Math.min(100, current.x + drag.dx)), y: Math.max(0, Math.min(100, current.y + drag.dy)) } : drag);
  }

  function endResourceDrag(event: React.PointerEvent) {
    if (!resourceDrag) return;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* pointer capture already ended */ }
    const targetSpace = spaceAt(resourceDrag);
    onPlace("resource", resourceDrag.id, targetSpace.id, { x: resourceDrag.x, y: resourceDrag.y });
    setResourceDrag(undefined);
  }

  return (
    <section className="grid h-full min-h-[620px] grid-cols-1 overflow-hidden border border-slate-200 bg-white xl:grid-cols-[minmax(0,1fr)_270px]">
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="flex items-center gap-2 text-[15px] font-bold"><MapPinned size={16} /> 운동장·옥외 도면</h2>
          <span className="text-[11px] text-slate-500">구역과 자원을 정확한 위치에 배치하고 다시 이동할 수 있습니다.</span>
        </div>
        <div className="min-h-0 flex-1 p-3">
          <div
            ref={boardRef}
            data-testid="outdoor-board"
            aria-label="운동장 옥외 배치 도면"
            className="relative h-full min-h-[560px] overflow-hidden border-2 border-slate-600 bg-[#e6eee5]"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => placeDrop(event)}
            onClick={(event) => {
              const position = point(event);
              const targetSpace = spaceAt(position);
              setSelectedSpaceId(targetSpace.id);
              if (selectedHouseholdId) onPlace("household", selectedHouseholdId, targetSpace.id, position);
              else if (pendingResource) onPlacePendingResource(targetSpace.id, position);
            }}
          >
            <div className="pointer-events-none absolute inset-x-[5%] top-[4%] h-[4%] bg-slate-300" />
            <div className="pointer-events-none absolute left-[6%] top-[4%] flex h-[4%] w-[35%] items-center justify-center text-[9px] font-bold text-slate-700">학교 본관 진입로</div>
            <div className="pointer-events-none absolute left-[7%] top-[14%] h-[34%] w-[35%] rounded-[50%] border-[10px] border-[#c8765c] bg-[#8dbc79] opacity-40" />
            <div className="pointer-events-none absolute bottom-[4%] left-[3%] flex items-center gap-1 text-[10px] font-bold text-emerald-800"><Flag size={12} /> 정문</div>

            {spaces.map((space) => (
              <div
                key={space.id}
                onClick={(event) => { event.stopPropagation(); setSelectedSpaceId(space.id); if (selectedHouseholdId) onPlace("household", selectedHouseholdId, space.id, point(event)); else if (pendingResource) onPlacePendingResource(space.id, point(event)); }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => placeDrop(event, space)}
                className={`absolute overflow-hidden border p-1 text-left ${kindClass[space.kind] ?? "border-slate-400 bg-white/70"} ${selectedSpaceId === space.id ? "ring-2 ring-ink" : ""}`}
                style={{ left: `${space.x}%`, top: `${space.y}%`, width: `${space.w}%`, height: `${space.h}%` }}
              >
                <span className="block truncate text-[10px] font-bold">{space.label}</span>
                {space.allowSleeping ? <span className="text-[9px] text-slate-600">{countPersonsInSpace(space.id, placements, households, evacuees)}/{getSpaceCapacity(space, "initial") || "-"}명</span> : null}
              </div>
            ))}

            {outdoorPlacements.map((placement, index) => {
              const position = positionFor(placement, index);
              return (
                <div key={placement.id} draggable onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: placement.targetType, targetId: placement.targetId }))} onClick={(event) => event.stopPropagation()} className="absolute z-30 flex -translate-x-1/2 -translate-y-1/2 cursor-grab items-center gap-1 rounded bg-ink px-2 py-1 text-[10px] font-bold text-white shadow" style={{ left: `${position.x}%`, top: `${position.y}%` }}>
                  <Move size={10} /> {placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}
                  <button type="button" title="배치 취소" onClick={() => onRemovePlacement(placement.id)} className="rounded bg-white/20 p-0.5"><X size={10} /></button>
                </div>
              );
            })}

            {outdoorResources.map((resource, index) => {
              const basePosition = positionFor(resource, index);
              const position = resourceDrag?.id === resource.id ? resourceDrag : basePosition;
              const footprint = resource.w && resource.h ? { w: resource.w, h: resource.h } : getResourceFootprint(resource.resourceType);
              return (
                <div
                  key={resource.id}
                  onPointerDown={(event) => beginResourceDrag(event, resource, basePosition)}
                  onPointerMove={moveResourceDrag}
                  onPointerUp={endResourceDrag}
                  onPointerCancel={() => setResourceDrag(undefined)}
                  onClick={(event) => event.stopPropagation()}
                  className={`absolute z-40 flex touch-none select-none items-center justify-center gap-1 border-2 border-orange-700 bg-orange-100 px-1 text-center text-[9px] font-black leading-3 text-orange-950 shadow ${footprint ? "cursor-move" : "-translate-x-1/2 -translate-y-1/2 rounded cursor-move"}`}
                  style={footprint
                    ? { left: `${Math.max(0, position.x - footprint.w / 2)}%`, top: `${Math.max(0, position.y - footprint.h / 2)}%`, width: `${footprint.w}%`, height: `${footprint.h}%` }
                    : { left: `${position.x}%`, top: `${position.y}%` }}
                  title="드래그해 자원 위치 이동"
                >
                  <Move size={10} className="shrink-0" /> <span>{resource.resourceType}</span>
                  <button type="button" title="자원 배치 취소" onPointerDown={(event) => event.stopPropagation()} onClick={() => onRemoveResource(resource.id)} className="absolute right-0 top-0 rounded bg-white/80 p-0.5"><X size={10} /></button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <aside className="thin-scrollbar min-h-0 overflow-auto border-l border-slate-200 bg-slate-50 p-3">
        <HouseholdPlacementQueue households={households} evacuees={evacuees} revealedDeckNos={revealedDeckNos} placements={placements} mapSpaces={mapSpaces} enabled={canPlaceHouseholds} selectedHouseholdId={selectedHouseholdId} onSelectHousehold={onSelectHousehold} />
        {selectedHouseholdId ? <p className="my-3 rounded border border-emerald-300 bg-emerald-50 p-2 text-[10px] font-bold leading-4 text-emerald-900">{selectedHouseholdId}세대 배치 중 · 도면의 원하는 구역을 클릭하세요.</p> : null}
        {pendingResource ? <p className="my-3 rounded border border-teal-300 bg-teal-50 p-2 text-[10px] font-bold leading-4 text-teal-900">{pendingResource.resourceType} 배치 중 · 권장 후보를 참고해 원하는 위치를 클릭하세요.</p> : null}
        <h3 className="mt-3 text-[12px] font-bold">선택 구역</h3>
        {selected ? (
          <div className="mt-2 border-b border-slate-200 pb-3 text-[11px] leading-5">
            <p className="text-[14px] font-bold">{selected.label}</p>
            <p>현재 인원 {countPersonsInSpace(selected.id, placements, households, evacuees)}명</p>
            <p>수용 기준 {getSpaceCapacity(selected, "initial") || "해당 없음"}</p>
            <p>배치 항목 {placements.filter((placement) => placement.spaceId === selected.id).length}개</p>
            <p>설치 자원 {resources.filter((resource) => resource.spaceId === selected.id).length}개</p>
          </div>
        ) : <p className="mt-2 border-b border-slate-200 pb-3 text-[11px] leading-5 text-slate-500">운동장 구역을 선택하면 배치 현황을 확인할 수 있습니다.</p>}
        <h3 className="mt-3 text-[12px] font-bold">자원 목록</h3>
        <p className="mb-2 mt-1 text-[10px] leading-4 text-slate-500">자원을 선택한 뒤 도면을 클릭하거나 원하는 위치로 드래그하세요.</p>
        <ResourcePalette selectedResourceType={pendingResource?.resourceType} onSelectResource={onSelectResource} />
      </aside>
    </section>
  );
}
