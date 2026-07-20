"use client";

import { Minus, MousePointer2, Plus, Route, SquareDashed, Trash2, Warehouse } from "lucide-react";
import { useRef, useState } from "react";
import type { CustomGymZone, Household, Placement, ResourcePlacement } from "@/domain/types";
import { createCapacityZone, GYM_AREA_M2 } from "@/domain/gym";
import { ResourcePalette } from "./ResourcePalette";

type Tool = "select" | CustomGymZone["kind"];

export function GymPlanner({
  placements,
  households,
  resources,
  zones,
  onPlace,
  onAddZone,
  onDeleteZone
}: {
  placements: Placement[];
  households: Household[];
  resources: ResourcePlacement[];
  zones: CustomGymZone[];
  onPlace: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string) => void;
  onAddZone: (zone: Omit<CustomGymZone, "id">) => void;
  onDeleteZone: (id: string) => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [zoneCapacity, setZoneCapacity] = useState(4);
  const [draft, setDraft] = useState<Omit<CustomGymZone, "id">>();

  const point = (event: React.PointerEvent) => {
    const rect = boardRef.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)), y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)) };
  };

  const gymPlacements = placements.filter((placement) => placement.spaceId === "gym-main");
  const gymResources = resources.filter((resource) => resource.spaceId === "gym-main");
  const allocatedArea = zones.filter((zone) => zone.kind === "placement").reduce((sum, zone) => sum + (zone.areaM2 ?? 0), 0);

  const addCapacityZone = (center: { x: number; y: number }) => {
    onAddZone(createCapacityZone(zoneCapacity, center));
  };

  return (
    <section className="grid h-full min-h-[620px] grid-cols-[minmax(0,1fr)_250px] overflow-hidden border border-slate-200 bg-white">
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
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
              <span className="min-w-14 text-center">{zoneCapacity}명 · {(zoneCapacity * 2.6).toFixed(1)}㎡</span>
              <button onClick={() => setZoneCapacity((value) => Math.min(20, value + 1))} title="수용인원 늘리기" className="rounded border border-slate-200 p-1"><Plus size={12} /></button>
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
              onPlace(target.targetType, target.targetId, "gym-main");
            }}
            onPointerDown={(event) => {
              if (tool === "select" || event.currentTarget !== event.target) return;
              const start = point(event);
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
              event.currentTarget.releasePointerCapture(event.pointerId);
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
            <FixedArea label="출입구 A" className="bottom-0 left-[3%] h-[5%] w-[14%] border-emerald-500 bg-emerald-100" />
            <FixedArea label="출입구 B" className="bottom-0 right-[3%] h-[5%] w-[14%] border-emerald-500 bg-emerald-100" />
            {zones.map((zone) => (
              <div key={zone.id} className={`absolute z-10 border-2 ${zone.kind === "passage" ? "border-sky-500 bg-sky-100/80" : "border-emerald-600 bg-emerald-100/70"}`} style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }}>
                <span className="block truncate px-1 text-[10px] font-bold">{zone.label}</span>
                <button onClick={() => onDeleteZone(zone.id)} title="구역 삭제" className="absolute right-0 top-0 rounded bg-white/80 p-0.5 text-slate-600"><Trash2 size={11} /></button>
              </div>
            ))}
            {draft ? <div className={`pointer-events-none absolute z-20 border-2 border-dashed ${draft.kind === "passage" ? "border-sky-600 bg-sky-100/60" : "border-emerald-700 bg-emerald-100/60"}`} style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.w}%`, height: `${draft.h}%` }} /> : null}
            <div className="pointer-events-none absolute left-3 top-[20%] z-20 max-w-[42%] space-y-1">
              {gymPlacements.map((placement) => (
                <span key={placement.id} className="mr-1 inline-block rounded bg-ink px-2 py-1 text-[10px] font-bold text-white">{placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}</span>
              ))}
            </div>
            <div className="absolute right-3 top-[20%] z-30 flex max-w-[42%] flex-wrap justify-end gap-1">
              {gymResources.map((resource) => (
                <span key={resource.id} draggable onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "resource", targetId: resource.id }))} className="cursor-grab rounded bg-orange-600 px-2 py-1 text-[10px] font-bold text-white" title="다시 드래그해 재배치">{resource.resourceType}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <aside className="thin-scrollbar overflow-auto border-l border-slate-200 bg-slate-50 p-3">
        <h3 className="text-[12px] font-bold">자원 목록</h3>
        <p className="mb-2 mt-1 text-[10px] leading-4 text-slate-500">자원을 체육관 도면으로 드래그해 배치합니다.</p>
        <ResourcePalette />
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
