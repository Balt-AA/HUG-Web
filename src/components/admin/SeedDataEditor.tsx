"use client";

import { useEffect, useState } from "react";
import { DataImportExport } from "./DataImportExport";

const files = [
  ["events", "이벤트카드"],
  ["households", "세대 데이터"],
  ["evacueeCards", "이재민 카드"],
  ["mapSpaces", "지도 공간"]
] as const;

export function SeedDataEditor() {
  const [selected, setSelected] = useState<(typeof files)[number][0]>("events");
  const [texts, setTexts] = useState<Record<string, string>>({});

  useEffect(() => {
    files.forEach(async ([key]) => {
      const response = await fetch(`/seed/${key}.json`);
      const text = await response.text();
      setTexts((current) => ({ ...current, [key]: text }));
    });
  }, []);

  const active = files.find(([key]) => key === selected)!;

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <aside className="rounded-md border border-slate-200 bg-white p-3">
        <h2 className="mb-3 text-[15px] font-bold">seed data</h2>
        <div className="space-y-1">
          {files.map(([key, label]) => (
            <button key={key} onClick={() => setSelected(key)} className={`w-full rounded-md px-3 py-2 text-left text-[13px] font-semibold ${selected === key ? "bg-ink text-white" : "hover:bg-slate-100"}`}>
              {label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-[12px] leading-5 text-slate-500">
          브라우저 보안상 편집 내용은 파일에 직접 저장하지 않고 export 됩니다. 실제 운용 전 export한 JSON을 seed 파일에 반영하면 됩니다.
        </p>
      </aside>
      <DataImportExport label={active[1]} value={texts[selected] ?? ""} onChange={(value) => setTexts((current) => ({ ...current, [selected]: value }))} />
    </div>
  );
}
