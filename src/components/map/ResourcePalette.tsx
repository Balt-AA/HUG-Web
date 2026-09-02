import { GripVertical } from "lucide-react";
import { defaultRules } from "@/data/defaultRules";
import type { ResourceType } from "@/domain/types";

export function ResourcePalette({
  selectedResourceType,
  onSelectResource
}: {
  selectedResourceType?: ResourceType;
  onSelectResource?: (resourceType?: ResourceType) => void;
} = {}) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {defaultRules.resourceTypes.map((resource) => (
        <button
          type="button"
          key={resource}
          draggable
          onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "resource", targetId: `new:${resource}` }))}
          onClick={() => onSelectResource?.(selectedResourceType === resource ? undefined : resource)}
          aria-label={`${resource} 선택 또는 드래그`}
          data-resource-type={resource}
          className={`flex cursor-grab items-center gap-1 rounded border bg-white px-2 py-1.5 text-left text-[10px] font-semibold leading-4 text-slate-700 hover:border-tealops ${selectedResourceType === resource ? "border-tealops ring-2 ring-teal-200" : "border-slate-200"}`}
          title={`${resource} 선택 또는 드래그`}
        >
          <GripVertical size={11} className="shrink-0 text-slate-400" /> {resource as ResourceType}
        </button>
      ))}
    </div>
  );
}
