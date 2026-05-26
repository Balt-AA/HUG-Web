import { countPersonsInSpace, getSpaceCapacity } from "@/domain/ruleEngine";
import type { EvacueePersonCard, Household, MapSpace as MapSpaceType, Placement, ResourcePlacement } from "@/domain/types";
import { ResourceIcon } from "./ResourceIcon";

const kindClass: Record<string, string> = {
  classroom: "border-teal-300 bg-teal-50 hover:bg-teal-100",
  gym: "border-teal-500 bg-teal-100 hover:bg-teal-200",
  medical: "border-rose-300 bg-rose-50 hover:bg-rose-100",
  toilet: "border-slate-300 bg-slate-100 text-slate-500",
  stairs: "border-slate-300 bg-slate-100 text-slate-500",
  office: "border-amber-300 bg-amber-50 text-amber-900",
  parking: "border-sky-300 bg-sky-50",
  yard: "border-emerald-300 bg-emerald-50",
  storage: "border-indigo-300 bg-indigo-50",
  restricted: "border-red-300 bg-red-50 text-red-700",
  corridor: "border-slate-300 bg-slate-50 text-slate-500",
  resource: "border-purple-300 bg-purple-50"
};

export function MapSpace({
  space,
  placements,
  households,
  evacuees,
  resources,
  areaStandard,
  selected,
  onDropTarget,
  onSelect
}: {
  space: MapSpaceType;
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  resources: ResourcePlacement[];
  areaStandard: "initial" | "recovery";
  selected?: boolean;
  onDropTarget: (targetType: "person" | "household" | "resource", targetId: string, spaceId: string) => void;
  onSelect: () => void;
}) {
  const persons = countPersonsInSpace(space.id, placements, households, evacuees);
  const capacity = getSpaceCapacity(space, areaStandard);
  const spaceResources = resources.filter((resource) => resource.spaceId === space.id);
  const className = kindClass[space.kind] ?? "border-slate-300 bg-white";

  return (
    <button
      type="button"
      onClick={onSelect}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const raw = event.dataTransfer.getData("application/x-webhug-target");
        if (!raw) return;
        const parsed = JSON.parse(raw) as { targetType: "person" | "household" | "resource"; targetId: string };
        onDropTarget(parsed.targetType, parsed.targetId, space.id);
      }}
      className={`absolute overflow-hidden rounded-md border p-1 text-left transition ${className} ${selected ? "ring-2 ring-ink" : ""}`}
      style={{ left: `${space.x}%`, top: `${space.y}%`, width: `${space.w}%`, height: `${space.h}%` }}
    >
      <span className="block truncate text-[11px] font-bold leading-4">{space.label}</span>
      <span className={`mt-0.5 inline-block rounded px-1 text-[10px] ${persons > capacity && capacity > 0 ? "bg-danger text-white" : "bg-white/80 text-slate-700"}`}>
        {persons}/{capacity || "-"}명
      </span>
      {spaceResources.length ? (
        <span className="mt-1 flex flex-wrap gap-1">
          {spaceResources.slice(0, 3).map((resource) => (
            <ResourceIcon key={resource.id} resource={resource} />
          ))}
        </span>
      ) : null}
    </button>
  );
}
