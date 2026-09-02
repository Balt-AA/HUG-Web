"use client";

import { Minus, MousePointer2, Plus, Route, SquareDashed, Trash2, Warehouse } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CustomGymZone, EvacueePersonCard, Household, MapSpace, Placement, ResourcePlacement, ResourceType } from "@/domain/types";
import { createCapacityZone, GYM_AREA_M2 } from "@/domain/gym";
import { HouseholdPlacementQueue } from "./HouseholdPlacementQueue";
import { ResourcePalette } from "./ResourcePalette";

type Tool = "select" | CustomGymZone["kind"];

type DragKind = "zone" | "resource" | "placement";

interface DragState {
  kind: DragKind;
  id: string;
  dx: number;
  dy: number;
  w: number;
  h: number;
  x: number;
  y: number;
}

export function GymPlanner({
  placements,
  households,
  evacuees,
  revealedDeckNos,
  mapSpaces,
  resources,
  zones,
  selectedHouseholdId,
  canPlaceHouseholds,
  pendingResource,
  onPlace,
  onSelectHousehold,
  onSelectResource,
  onPlacePendingResource,
  onAddZone,
  onDeleteZone,
  onMoveItem,
  onRemovePlacement,
  onRemoveResource
}: {
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  revealedDeckNos: number[];
  mapSpaces: MapSpace[];
  resources: ResourcePlacement[];
  zones: CustomGymZone[];
  selectedHouseholdId?: string;
  canPlaceHouseholds: boolean;
  pendingResource?: { resourceType: ResourceType; sourceEventDeckNo?: number };
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string, position?: { x: number; y: number; zoneId?: string }) => void;
  onSelectHousehold: (householdId?: string) => void;
  onSelectResource: (resourceType?: ResourceType) => void;
  onPlacePendingResource: (spaceId: string, position: { x: number; y: number }) => void;
  onAddZone: (zone: Omit<CustomGymZone, "id">) => void;
  onDeleteZone: (id: string) => void;
  onMoveItem: (kind: DragKind, id: string, position: { x: number; y: number; zoneId?: string }) => void;
  onRemovePlacement: (id: string) => void;
  onRemoveResource: (id: string) => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [zoneCapacity, setZoneCapacity] = useState(4);
  const [draft, setDraft] = useState<Omit<CustomGymZone, "id">>();
  const [drag, setDrag] = useState<DragState | null>(null);
  const [placementNotice, setPlacementNotice] = useState("");

  useEffect(() => {
    if (!selectedHouseholdId) return;
    const household = households.find((item) => String(item.householdNo) === selectedHouseholdId);
    if (household) setZoneCapacity(Math.max(1, Math.min(50, household.memberCount)));
  }, [households, selectedHouseholdId]);

  const point = (event: { clientX: number; clientY: number }) => {
    const rect = boardRef.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)), y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)) };
  };

  const gymPlacements = placements.filter((placement) => placement.spaceId === "gym-main");
  const gymResources = resources.filter((resource) => resource.spaceId === "gym-main");
  const allocatedArea = zones.filter((zone) => zone.kind === "placement").reduce((sum, zone) => sum + (zone.areaM2 ?? 0), 0);

  const addCapacityZone = (center: { x: number; y: number }) => {
    onAddZone(createCapacityZone(zoneCapacity, center));
  };

  const beginDrag = (event: React.PointerEvent, kind: DragKind, id: string, origin?: { x: number; y: number }, size?: { w: number; h: number }) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const current = point(event);
    setDrag({
      kind,
      id,
      dx: origin ? origin.x - current.x : 0,
      dy: origin ? origin.y - current.y : 0,
      w: size?.w ?? 0,
      h: size?.h ?? 0,
      x: origin?.x ?? current.x,
      y: origin?.y ?? current.y
    });
  };

  const moveDrag = (event: React.PointerEvent) => {
    if (!drag) return;
    const current = point(event);
    setDrag((state) => state ? {
      ...state,
      x: Math.max(0, Math.min(100 - state.w, current.x + state.dx)),
      y: Math.max(0, Math.min(100 - state.h, current.y + state.dy))
    } : state);
  };

  const endDrag = (event: React.PointerEvent) => {
    if (!drag) return;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* capture already released */ }
    if (drag.kind === "placement") {
      const targetZone = zones.find((zone) => zone.kind === "placement" && drag.x >= zone.x && drag.x <= zone.x + zone.w && drag.y >= zone.y && drag.y <= zone.y + zone.h);
      if (!targetZone) {
        setPlacementNotice("세대는 녹색 수용구역 안에서만 이동할 수 있습니다.");
        setDrag(null);
        return;
      }
      onMoveItem(drag.kind, drag.id, { x: drag.x, y: drag.y, zoneId: targetZone.id });
    } else {
      onMoveItem(drag.kind, drag.id, { x: drag.x, y: drag.y });
    }
    setDrag(null);
  };

  const dragHandlers = (kind: DragKind, id: string, origin?: { x: number; y: number }, size?: { w: number; h: number }) => ({
    onPointerDown: (event: React.PointerEvent) => beginDrag(event, kind, id, origin, size),
    onPointerMove: moveDrag,
    onPointerUp: endDrag,
    onPointerCancel: () => setDrag(null)
  });

  const dragPos = (kind: DragKind, id: string) => drag && drag.kind === kind && drag.id === id ? { x: drag.x, y: drag.y } : undefined;
  const chipPos = (kind: "resource" | "placement", item: { id: string; x?: number; y?: number }) =>
    dragPos(kind, item.id) ?? (item.x != null && item.y != null ? { x: item.x, y: item.y } : undefined);

  const positionedResources = gymResources.filter((resource) => chipPos("resource", resource));
  const stackedResources = gymResources.filter((resource) => !chipPos("resource", resource));
  const positionedPlacements = gymPlacements.filter((placement) => chipPos("placement", placement));
  const stackedPlacements = gymPlacements.filter((placement) => !chipPos("placement", placement));
  const placementLabel = (placement: Placement) => placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`;
  const personsOf = (placement: Placement) => placement.targetType === "household"
    ? households.find((household) => String(household.householdNo) === placement.targetId)?.memberCount ?? 1
    : 1;
  const zoneOccupants = (zone: CustomGymZone) => gymPlacements.reduce((sum, placement) => {
    const pos = chipPos("placement", placement);
    const belongsToZone = placement.zoneId === zone.id || (!placement.zoneId && pos && pos.x >= zone.x && pos.x <= zone.x + zone.w && pos.y >= zone.y && pos.y <= zone.y + zone.h);
    return belongsToZone
      ? sum + personsOf(placement)
      : sum;
  }, 0);

  return (
    <section className="grid h-full min-h-[620px] grid-cols-1 overflow-hidden border border-slate-200 bg-white xl:grid-cols-[minmax(0,1fr)_270px]">
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2">
          <h2 className="flex items-center gap-2 text-[15px] font-bold"><Warehouse size={16} /> 체육관 도면</h2>
          <div className="flex rounded-md border border-slate-200 p-0.5">
            {([
              ["select", "선택", MousePointer2],
              ["passage", "통로", Route],
              ["placement", "배치구역", SquareDashed]
            ] as const).map(([id, label, Icon]) => (
              <button key={id} onClick={() => setTool(id)} title={`${label} 도구`} className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold ${tool === id ? "bg-ink text-white" : "text-slate-600"}`}><Icon size={13} /> {label}</button>
            ))}
          </div>
          {tool === "placement" ? (
            <div className="ml-2 flex items-center gap-1 border-l border-slate-200 pl-2 text-[11px] font-bold">
              <button onClick={() => setZoneCapacity((value) => Math.max(1, value - 1))} title="수용인원 줄이기" className="rounded border border-slate-200 p-1"><Minus size={12} /></button>
              <label className="flex items-center gap-1"><input type="number" min={1} max={50} value={zoneCapacity} onChange={(event) => setZoneCapacity(Math.max(1, Math.min(50, Number(event.target.value) || 1)))} className="w-14 rounded border border-slate-300 p-1 text-center" aria-label="배치구역 수용인원" />명</label>
              <span className="min-w-14 text-center">{(zoneCapacity * 2.6).toFixed(1)}㎡</span>
              <button onClick={() => setZoneCapacity((value) => Math.min(50, value + 1))} title="수용인원 늘리기" className="rounded border border-slate-200 p-1"><Plus size={12} /></button>
            </div>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 p-3">
          <div
            ref={boardRef}
            data-testid="gym-board"
            aria-label="체육관 배치 도면"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const raw = event.dataTransfer.getData("application/x-webhug-target");
              if (!raw) return;
              const target = JSON.parse(raw) as { targetType: "person" | "household" | "resource"; targetId: string };
              if (target.targetType !== "resource") {
                setPlacementNotice("세대를 먼저 수용구역 위로 드래그하세요. 수용구역은 인원당 2.6㎡로 생성됩니다.");
                return;
              }
              onPlace(target.targetType, target.targetId, "gym-main", point(event));
            }}
            onPointerDown={(event) => {
              if (event.currentTarget !== event.target) return;
              const start = point(event);
              if (tool === "select") {
                if (pendingResource) onPlacePendingResource("gym-main", start);
                return;
              }
              if (tool === "placement") {
                addCapacityZone(start);
                return;
              }
              event.currentTarget.setPointerCapture(event.pointerId);
              drawStartRef.current = start;
              setDraft({ kind: "passage", label: "이동 통로", x: start.x, y: start.y, w: 0, h: 0 });
            }}
            onPointerMove={(event) => {
              if (!draft) return;
              const current = point(event);
              const start = drawStartRef.current;
              if (!start) return;
              setDraft((zone) => zone ? { ...zone, x: Math.min(start.x, current.x), y: Math.min(start.y, current.y), w: Math.abs(current.x - start.x), h: Math.abs(current.y - start.y) } : zone);
            }}
            onPointerUp={(event) => {
              if (!draft) return;
              try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* capture already released */ }
              if (draft.w >= 2 && draft.h >= 2) onAddZone(draft);
              setDraft(undefined);
              drawStartRef.current = null;
            }}
            className={`relative h-full min-h-[540px] select-none overflow-hidden border-2 border-slate-700 bg-[linear-gradient(90deg,#dce5e4_1px,transparent_1px),linear-gradient(#dce5e4_1px,transparent_1px)] bg-[size:20px_20px] ${tool === "select" ? "cursor-default" : "cursor-crosshair"}`}
          >
            <FixedArea label="무대" className="left-[28%] top-0 h-[10%] w-[44%] border-slate-600 bg-slate-200" />
            <FixedArea label="창고 1" className="left-0 top-0 h-[18%] w-[14%] border-indigo-400 bg-indigo-50" />
            <FixedArea label="창고 2" className="right-0 top-0 h-[18%] w-[14%] border-indigo-400 bg-indigo-50" />
            <FixedArea label="콘크리트 테라스" className="bottom-0 left-[22%] h-[9%] w-[56%] border-slate-400 bg-slate-100" />
            <DoorArea label="출입구 A" className="bottom-0 left-[3%] h-[9%] w-[15%]" />
            <DoorArea label="출입구 B" className="bottom-0 right-[3%] h-[9%] w-[15%]" />
            {zones.map((zone) => {
              const position = dragPos("zone", zone.id) ?? { x: zone.x, y: zone.y };
              const occupants = zone.kind === "placement" ? zoneOccupants(zone) : 0;
              const overCapacity = zone.kind === "placement" && (zone.capacity ?? 0) > 0 && occupants > (zone.capacity ?? 0);
              return (
                <div
                  key={zone.id}
                  {...dragHandlers("zone", zone.id, { x: zone.x, y: zone.y }, { w: zone.w, h: zone.h })}
                  onDragOver={(event) => { if (zone.kind === "placement") event.preventDefault(); }}
                  onDrop={(event) => {
                    if (zone.kind !== "placement") return;
                    event.preventDefault();
                    event.stopPropagation();
                    const raw = event.dataTransfer.getData("application/x-webhug-target");
                    if (!raw) return;
                    const target = JSON.parse(raw) as { targetType: "person" | "household" | "resource"; targetId: string };
                    const position = point(event);
                    onPlace(target.targetType, target.targetId, "gym-main", target.targetType === "resource" ? position : { ...position, zoneId: zone.id });
                    setPlacementNotice("");
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (selectedHouseholdId && zone.kind === "placement") {
                      onPlace("household", selectedHouseholdId, "gym-main", { x: zone.x + zone.w / 2, y: zone.y + zone.h / 2, zoneId: zone.id });
                      setPlacementNotice("");
                    } else if (pendingResource) {
                      onPlacePendingResource("gym-main", point(event));
                    }
                  }}
                  title="드래그해 위치 이동 · 배치구역 위로 이재민 카드를 드롭해 배치"
                  className={`absolute z-10 cursor-move touch-none border-2 ${zone.kind === "passage" ? "border-sky-500 bg-sky-100/80" : overCapacity ? "border-red-600 bg-red-100/70" : "border-emerald-600 bg-emerald-100/70"} ${dragPos("zone", zone.id) ? "opacity-80 shadow-lg" : ""}`}
                  style={{ left: `${position.x}%`, top: `${position.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }}
                >
                  <span className="block truncate px-1 text-[10px] font-bold">{zone.label}</span>
                  {zone.kind === "placement" ? (
                    <span className={`block px-1 text-[9px] font-bold ${overCapacity ? "text-red-700" : "text-emerald-800"}`}>배치 {occupants}/{zone.capacity ?? 0}명</span>
                  ) : null}
                  <button onPointerDown={(event) => event.stopPropagation()} onClick={() => onDeleteZone(zone.id)} title="구역 삭제" className="absolute right-0 top-0 rounded bg-white/80 p-0.5 text-slate-600"><Trash2 size={11} /></button>
                </div>
              );
            })}
            {draft ? <div className={`pointer-events-none absolute z-20 border-2 border-dashed ${draft.kind === "passage" ? "border-sky-600 bg-sky-100/60" : "border-emerald-700 bg-emerald-100/60"}`} style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.w}%`, height: `${draft.h}%` }} /> : null}
            {positionedPlacements.map((placement) => {
              const position = chipPos("placement", placement)!;
              return (
                <span
                  key={placement.id}
                  {...dragHandlers("placement", placement.id, position)}
                  title="드래그해 세부 위치 조정"
                  className={`absolute z-30 inline-flex -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center gap-1 rounded bg-ink px-2 py-1 text-[10px] font-bold text-white ${dragPos("placement", placement.id) ? "opacity-80 shadow-lg" : ""}`}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                >{placementLabel(placement)}<RemoveChipButton onRemove={() => onRemovePlacement(placement.id)} /></span>
              );
            })}
            {positionedResources.map((resource) => {
              const position = chipPos("resource", resource)!;
              return (
                <span
                  key={resource.id}
                  {...dragHandlers("resource", resource.id, position)}
                  title="드래그해 세부 위치 조정"
                  className={`absolute z-30 inline-flex -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center gap-1 rounded bg-orange-600 px-2 py-1 text-[10px] font-bold text-white ${dragPos("resource", resource.id) ? "opacity-80 shadow-lg" : ""}`}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                >{resource.resourceType}<RemoveChipButton onRemove={() => onRemoveResource(resource.id)} /></span>
              );
            })}
            <div className="absolute left-3 top-[20%] z-20 max-w-[42%] space-y-1">
              {stackedPlacements.map((placement) => (
                <span key={placement.id} {...dragHandlers("placement", placement.id)} title="드래그해 도면 위 위치 지정" className="mr-1 inline-flex cursor-move touch-none items-center gap-1 rounded bg-ink px-2 py-1 text-[10px] font-bold text-white">{placementLabel(placement)}<RemoveChipButton onRemove={() => onRemovePlacement(placement.id)} /></span>
              ))}
            </div>
            <div className="absolute right-3 top-[20%] z-30 flex max-w-[42%] flex-wrap justify-end gap-1">
              {stackedResources.map((resource) => (
                <span key={resource.id} {...dragHandlers("resource", resource.id)} title="드래그해 도면 위 위치 지정" className="inline-flex cursor-move touch-none items-center gap-1 rounded bg-orange-600 px-2 py-1 text-[10px] font-bold text-white">{resource.resourceType}<RemoveChipButton onRemove={() => onRemoveResource(resource.id)} /></span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <aside className="thin-scrollbar max-h-[620px] overflow-auto border-t border-slate-200 bg-slate-50 p-3 xl:max-h-none xl:border-l xl:border-t-0">
        <HouseholdPlacementQueue households={households} evacuees={evacuees} revealedDeckNos={revealedDeckNos} placements={placements} mapSpaces={mapSpaces} gymZones={zones} enabled={canPlaceHouseholds} selectedHouseholdId={selectedHouseholdId} onSelectHousehold={onSelectHousehold} />
        {selectedHouseholdId ? <p className="my-3 rounded border border-emerald-300 bg-emerald-50 p-2 text-[10px] font-bold leading-4 text-emerald-900">{selectedHouseholdId}세대 선택됨 · 세대원 수가 수용구역 기본값에 반영되었습니다. 배치구역을 만든 뒤 해당 구역을 클릭하세요.</p> : null}
        {pendingResource ? <p className="my-3 rounded border border-teal-300 bg-teal-50 p-2 text-[10px] font-bold leading-4 text-teal-900">{pendingResource.resourceType} 배치 중 · 체육관의 원하는 위치를 클릭하세요.</p> : null}
        {placementNotice ? <p className="my-3 rounded border border-amber-300 bg-amber-50 p-2 text-[10px] font-bold leading-4 text-amber-900">{placementNotice}</p> : null}
        <h3 className="text-[12px] font-bold">자원 목록</h3>
        <p className="mb-2 mt-1 text-[10px] leading-4 text-slate-500">자원을 체육관 도면의 원하는 위치로 드래그해 배치하고, 배치된 항목·구역은 다시 드래그해 세부 위치를 조정합니다.</p>
        <ResourcePalette selectedResourceType={pendingResource?.resourceType} onSelectResource={onSelectResource} />
        <div className="mt-4 border-t border-slate-200 pt-3 text-[11px]">
          <p className="font-bold">실시간 현황</p>
          <p className="mt-1">세대·개인 {gymPlacements.length}개</p>
          <p>운영 자원 {gymResources.length}개</p>
          <p>통로 {zones.filter((zone) => zone.kind === "passage").length}개</p>
          <p>배치구역 {zones.filter((zone) => zone.kind === "placement").length}개</p>
          <p>배치면적 {allocatedArea.toFixed(1)}/{GYM_AREA_M2}㎡</p>
          <p>계획 수용인원 {zones.filter((zone) => zone.kind === "placement").reduce((sum, zone) => sum + (zone.capacity ?? 0), 0)}명</p>
        </div>
      </aside>
    </section>
  );
}

function FixedArea({ label, className }: { label: string; className: string }) {
  return <div className={`pointer-events-none absolute z-0 flex items-center justify-center border text-[10px] font-bold text-slate-700 ${className}`}>{label}</div>;
}

function DoorArea({ label, className }: { label: string; className: string }) {
  return (
    <div className={`pointer-events-none absolute z-20 flex items-center justify-center border-x-4 border-t-4 border-emerald-800 bg-emerald-100 text-[11px] font-black text-emerald-950 shadow-[inset_0_5px_0_white] ${className}`}>
      <span className="rounded bg-white px-1.5 py-0.5 shadow-sm">{label}</span>
    </div>
  );
}

function RemoveChipButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      type="button"
      title="배치 취소"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onRemove}
      className="rounded bg-white/25 px-1 leading-none hover:bg-white/50"
    >×</button>
  );
}
