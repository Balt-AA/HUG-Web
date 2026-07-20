"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AuthGate } from "@/components/auth/AuthGate";
import { AarReport } from "@/components/feedback/AarReport";
import { generateAar } from "@/domain/aar";
import type { TrainingSession } from "@/domain/types";
import { downloadText, objectsToCsv } from "@/lib/export";
import { loadSession, saveWbltResult } from "@/lib/storage";
import { useAuth } from "@/providers/AuthProvider";

const questions = [
  ["학습효과", "프로그램은 내가 학습을 이해하는 데 도움이 되었다."],
  ["학습효과", "프로그램은 새로운 것을 배우는 데 도움이 되었다."],
  ["학습효과", "프로그램을 사용하면서 학습이 향상되었다."],
  ["학습효과", "프로그램 학습 속도는 적절하였다."],
  ["학습효과", "프로그램은 내가 학습목표를 달성하는 데 도움이 되었다."],
  ["설계 품질", "프로그램의 지시사항은 명확하였다."],
  ["설계 품질", "프로그램은 사용하기 쉬웠다."],
  ["설계 품질", "프로그램은 정보를 찾기 쉬웠다."],
  ["설계 품질", "프로그램의 그래픽·영상은 학습을 도왔다."],
  ["설계 품질", "프로그램의 도움 기능은 유용하였다."],
  ["참여도", "프로그램은 나의 흥미를 유지시켜 주었다."],
  ["참여도", "프로그램은 나를 도전하게 만들어주었다."],
  ["참여도", "프로그램은 창의적이었다."],
  ["참여도", "프로그램은 즐거운 학습 경험을 제공하였다."]
] as const;

export default function AarPage() {
  return <AuthGate><AarContent /></AuthGate>;
}

function AarContent() {
  const { profile } = useAuth();
  const [session, setSession] = useState<TrainingSession | undefined>();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => setSession(loadSession()), []);
  const report = useMemo(() => (session ? generateAar(session) : undefined), [session]);

  if (session && !session.completedAt && profile?.role === "trainee") {
    return (
      <AppShell title="Web-HUG AAR" subtitle="훈련 진행 중">
        <div className="mx-auto max-w-4xl px-5 py-8">
          <p className="rounded-md border border-slate-200 bg-white p-5 text-[14px] leading-7">
            훈련이 아직 진행 중입니다. 평가표와 AAR 보고서는 교관이 훈련을 종료한 후에 열람할 수 있습니다.
          </p>
          <Link href="/training" className="mt-4 inline-block rounded-md bg-tealops px-4 py-3 text-[14px] font-bold text-white">훈련으로 돌아가기</Link>
        </div>
      </AppShell>
    );
  }

  if (!session || !report) {
    return (
      <AppShell title="Web-HUG AAR" subtitle="저장된 훈련 세션 없음">
        <div className="mx-auto max-w-4xl px-5 py-8">
          <p className="rounded-md border border-slate-200 bg-white p-5 text-[14px]">AAR을 생성할 훈련 세션이 없습니다.</p>
          <Link href="/training" className="mt-4 inline-block rounded-md bg-tealops px-4 py-3 text-[14px] font-bold text-white">훈련 시작</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Web-HUG AAR" subtitle="자동 평가와 WBLT 설문">
      <div className="mx-auto max-w-7xl space-y-6 px-5 py-5">
        <AarReport report={report} />
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[18px] font-bold">WBLT 평가 설문</h2>
            <button
              className="rounded-md bg-ink px-3 py-2 text-[12px] font-bold text-white"
              onClick={async () => {
                const result = {
                  teamName: session.settings.teamName,
                  at: new Date().toISOString(),
                  ...Object.fromEntries(questions.map(([, q], index) => [`q${index + 1}`, answers[q] ?? ""]))
                };
                try {
                  await saveWbltResult(result);
                  downloadText("web-hug-wblt.csv", objectsToCsv([result]), "text/csv;charset=utf-8");
                  setSaved(true);
                } catch (error) {
                  window.alert(error instanceof Error ? error.message : "설문 결과를 저장하지 못했습니다.");
                }
              }}
            >
              설문 CSV export
            </button>
          </div>
          <div className="space-y-3">
            {questions.map(([area, question], index) => (
              <div key={question} className="grid items-center gap-3 rounded bg-slate-50 p-3 md:grid-cols-[100px_1fr_220px]">
                <p className="text-[12px] font-bold text-tealops">{area}</p>
                <p className="text-[13px]">{index + 1}. {question}</p>
                <div className="flex justify-between">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <label key={score} className="flex items-center gap-1 text-[12px]">
                      <input type="radio" name={question} checked={answers[question] === score} onChange={() => setAnswers((current) => ({ ...current, [question]: score }))} />
                      {score}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {saved ? <p className="mt-3 text-[12px] font-bold text-tealops">설문 결과를 저장하고 CSV로 내보냈습니다.</p> : null}
        </section>
      </div>
    </AppShell>
  );
}
