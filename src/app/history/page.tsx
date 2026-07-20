"use client";

import { ChevronDown, ChevronUp, History, RefreshCcw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AuthGate } from "@/components/auth/AuthGate";
import { AarReport } from "@/components/feedback/AarReport";
import { generateAar } from "@/domain/aar";
import { deleteTrainingRecord, loadTrainingRecords, type TrainingRecord } from "@/lib/trainingHistory";
import { useAuth } from "@/providers/AuthProvider";

export default function HistoryPage() {
  return <AuthGate><HistoryContent /></AuthGate>;
}

function HistoryContent() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<TrainingRecord[]>();
  const [selectedId, setSelectedId] = useState<string>();

  const reload = useCallback(async () => {
    const result = await loadTrainingRecords();
    setRecords(result.records);
  }, []);

  useEffect(() => {
    if (profile && profile.role !== "trainee") reload();
  }, [profile, reload]);

  if (!profile) return null;
  if (profile.role === "trainee") {
    return (
      <AppShell title="훈련 기록" subtitle="교관·관리자 전용">
        <div className="mx-auto max-w-4xl px-5 py-8">
          <p className="rounded-md border border-slate-200 bg-white p-5 text-[14px]">훈련 기록 열람은 교관·관리자 계정만 가능합니다.</p>
        </div>
      </AppShell>
    );
  }

  const selected = records?.find((record) => record.id === selectedId);

  return (
    <AppShell title="훈련 기록" subtitle="종료된 훈련 자동 기록 · 로컬 서버 SQLite">
      <div className="mx-auto max-w-7xl space-y-4 px-5 py-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[18px] font-bold"><History size={18} /> 이전 훈련 목록 {records ? `(${records.length}건)` : ""}</h2>
          <button onClick={reload} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold"><RefreshCcw size={13} /> 새로고침</button>
        </div>
        {!records ? (
          <p className="rounded-md border border-slate-200 bg-white p-5 text-[13px]">훈련 기록을 불러오는 중입니다.</p>
        ) : !records.length ? (
          <p className="rounded-md border border-dashed border-slate-300 bg-white p-6 text-[13px] leading-6 text-slate-500">
            아직 저장된 훈련 기록이 없습니다. 훈련 화면에서 <strong>훈련 종료</strong> 버튼을 누르면 점수·통계·AAR이 자동으로 기록됩니다.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
            <table className="w-full min-w-[860px] text-left text-[12px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2">종료 일시</th>
                  <th className="px-3 py-2">팀명</th>
                  <th className="px-3 py-2">공유 코드</th>
                  <th className="px-3 py-2">교관</th>
                  <th className="px-3 py-2">모드</th>
                  <th className="px-3 py-2 text-right">총점</th>
                  <th className="px-3 py-2 text-right">등록 이재민</th>
                  <th className="px-3 py-2 text-right">배치 세대</th>
                  <th className="px-3 py-2 text-right">이벤트 처리</th>
                  <th className="px-3 py-2 text-right">경고</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className={`border-b border-slate-100 ${selectedId === record.id ? "bg-teal-50/60" : "hover:bg-slate-50"}`}>
                    <td className="px-3 py-2 font-semibold">{record.completedAt ? new Date(record.completedAt).toLocaleString("ko-KR") : "-"}</td>
                    <td className="px-3 py-2">{record.teamName}</td>
                    <td className="px-3 py-2">{record.teamCode ?? "-"}</td>
                    <td className="px-3 py-2">{record.instructorName}</td>
                    <td className="px-3 py-2">{record.mode}</td>
                    <td className="px-3 py-2 text-right font-bold">{record.score.total}</td>
                    <td className="px-3 py-2 text-right">{record.stats.registeredEvacuees ?? 0}</td>
                    <td className="px-3 py-2 text-right">{record.stats.placedHouseholds ?? 0}</td>
                    <td className="px-3 py-2 text-right">{record.stats.complaintsCompleted ?? 0}/{record.stats.complaintsTotal ?? 0}</td>
                    <td className="px-3 py-2 text-right">{record.stats.warningsCritical ?? 0}건 심각 · 총 {record.stats.warningsTotal ?? 0}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => setSelectedId((current) => current === record.id ? undefined : record.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-bold"
                        >
                          {selectedId === record.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />} AAR
                        </button>
                        {profile.role === "admin" ? (
                          <button
                            onClick={async () => {
                              if (!window.confirm(`${record.teamName} 훈련 기록을 삭제할까요?`)) return;
                              await deleteTrainingRecord(record.id);
                              setSelectedId((current) => current === record.id ? undefined : current);
                              reload();
                            }}
                            title="기록 삭제"
                            className="rounded border border-red-200 p-1 text-red-600"
                          ><Trash2 size={12} /></button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {selected?.session ? (
          <section className="rounded-md border border-teal-200 bg-white p-4">
            <p className="mb-3 border-b border-slate-200 pb-2 text-[13px] font-bold text-tealops">
              {selected.teamName} · {new Date(selected.completedAt).toLocaleString("ko-KR")} 훈련의 AAR 보고서
            </p>
            <AarReport report={generateAar(selected.session)} />
          </section>
        ) : selected ? (
          <p className="rounded-md border border-slate-200 bg-white p-4 text-[12px] text-slate-500">이 기록에는 세션 스냅샷이 없어 요약 정보만 제공합니다.</p>
        ) : null}
      </div>
    </AppShell>
  );
}
