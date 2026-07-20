import type { ResourcePlacement } from "@/domain/types";

export function ResourceIcon({ resource }: { resource: ResourcePlacement }) {
  const label = resource.resourceType.slice(0, 4);
  return (
    <span
      draggable
      onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "resource", targetId: resource.id }))}
      className="inline-flex cursor-grab items-center rounded bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-white"
      title={`${resource.resourceType} 다시 배치`}
    >
      {label}
    </span>
  );
}
