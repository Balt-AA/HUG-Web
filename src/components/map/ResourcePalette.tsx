import { GripVertical } from "lucide-react";
import { defaultRules } from "@/data/defaultRules";
import type { ResourceType } from "@/domain/types";

export function ResourcePalette() {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {defaultRules.resourceTypes.map((resource) => (
        <div
          key={resource}
          draggable
          onDragStart={(event) => event.dataTransfer.setData("application/x-webhug-target", JSON.stringify({ targetType: "resource", targetId: `new:${resource}` }))}
          aria-label={`${resource} 드래그`}
          data-resource-type={resource}
          className="flex cursor-grab items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold leading-4 text-slate-700 hover:border-tealops"
          title={`${resource} 드래그`}
        >
          <GripVertical size={11} className="shrink-0 text-slate-400" /> {resource as ResourceType}
        </div>
      ))}
    </div>
  );
}
