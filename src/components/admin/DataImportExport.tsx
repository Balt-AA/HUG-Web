"use client";

import { Upload, Download } from "lucide-react";
import { downloadText } from "@/lib/export";

export function DataImportExport({
  label,
  value,
  onChange
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[14px] font-bold">{label}</h3>
        <div className="flex gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[12px] font-bold">
            <Upload size={14} /> import
            <input
              type="file"
              accept=".json,.csv"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                onChange(await file.text());
              }}
            />
          </label>
          <button className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[12px] font-bold" onClick={() => downloadText(`${label}.json`, value, "application/json;charset=utf-8")}>
            <Download size={14} /> export
          </button>
        </div>
      </div>
      <textarea className="h-72 w-full rounded-md border border-slate-200 bg-slate-50 p-2 font-mono text-[11px]" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
