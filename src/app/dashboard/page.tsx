"use client";

import { ArrowRight, Building2, ClipboardList, Database, FileCheck2, History, Plus, RefreshCcw, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AuthGate } from "@/components/auth/AuthGate";
import { AppShell } from "@/components/layout/AppShell";
import { roleLabel } from "@/domain/auth";
import type { ActiveTrainingSessionSummary } from "@/domain/types";
import { fetchActiveTrainingSessions, usesPollingSync } from "@/lib/sharedSession";
import { useAuth } from "@/providers/AuthProvider";

export default function DashboardPage() {
  return <AuthGate><Dashboard /></AuthGate>;
}

function Dashboard() {
  const { profile } = useAuth();
  const [activeSessions, setActiveSessions] = useState<ActiveTrainingSessionSummary[]>();
  const [sessionError, setSessionError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadActiveSessions = useCallback(async () => {
    if (!profile || profile.role === "trainee") return;
    setRefreshing(true);
    try {
      setActiveSessions(await fetchActiveTrainingSessions());
      setSessionError("");
    } catch (reason) {
      setSessionError(reason instanceof Error ? reason.message : "진행 중 훈련을 불러오지 못했습니다.");
    } finally {
      setRefreshing(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile || profile.role === "trainee") return;
    void loadActiveSessions();
    const timer = window.setInterval(() => void loadActiveSessions(), 15_000);
    return () => window.clearInterval(timer);
  }, [loadActiveSessions, profile]);

  if (!profile) return null;
  const links = [
    { href: "/training", label: profile.role === "trainee" ? "공유 훈련 입장" : "공유 훈련 관리", description: profile.role === "trainee" ? "공유 코드로 배정된 훈련 입장" : "새 훈련 생성 또는 공유 코드 입장", icon: ClipboardList, visible: true },
    { href: "/aar", label: "AAR 보고서", description: "평가표, 경고, 의사결정 기록", icon: FileCheck2, visible: true },
    { href: "/history", label: "훈련 기록", description: "종료된 훈련의 점수·AAR 열람", icon: History, visible: profile.role !== "trainee" },
    { href: "/admin", label: "훈련 데이터", description: "카드와 지도 seed 데이터 관리", icon: Database, visible: profile.role === "admin" },
    { href: "/admin/accounts", label: "계정 관리", description: "교육생·강사·관리자 계정과 역할", icon: Users, visible: profile.role === "admin" }
  ].filter((item) => item.visible);
  return (
    <AppShell title="Web-HUG 대시보드" subtitle={`${profile.displayName} · ${roleLabel[profile.role]}`}>
      <div className="mx-auto max-w-6xl px-5 py-7">
        <section className="grid gap-5 border-y border-slate-200 py-6 lg:grid-cols-[1fr_360px]">
          <div>
            <p className="text-[12px] font-bold text-tealops">{roleLabel[profile.role]}</p>
            <h2 className="mt-1 text-[25px] font-bold">{profile.displayName}</h2>
            <p className="mt-2 text-[13px] text-slate-500">동기화 모드: {usesPollingSync ? "클라우드 공유 동기화" : "로컬 서버 실시간 협업"}</p>
          </div>
          <div className="border-l-4 border-tealops bg-white px-4 py-3 text-[12px] leading-6">
            <p className="font-bold">세부 역할</p>
            {profile.role !== "trainee" ? <p>{profile.role === "admin" ? "강사 전체 권한 + 관리자 기능" : "전체 훈련 현황·메뉴"}</p> : profile.detailedRoles.length ? profile.detailedRoles.map((role) => <p key={role}>{role}</p>) : <p>훈련 입장 시 세부 역할 선택</p>}
          </div>
        </section>
        {profile.role !== "trainee" ? (
          <ActiveSessionsPanel
            sessions={activeSessions}
            error={sessionError}
            refreshing={refreshing}
            onRefresh={loadActiveSessions}
          />
        ) : null}
        <section className="mt-6 grid gap-3 md:grid-cols-2">
          {links.map(({ href, label, description, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-4 border border-slate-200 bg-white p-4 hover:border-tealops">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-slate-100 text-ink"><Icon size={19} /></span>
              <span><strong className="block text-[14px]">{label}</strong><span className="mt-1 block text-[12px] text-slate-500">{description}</span></span>
            </Link>
          ))}
        </section>
        <section className="mt-7 grid gap-3 md:grid-cols-3">
          <Metric icon={Building2} label="지도" value="학교·체육관·운동장" />
          <Metric icon={ShieldCheck} label="권한" value={roleLabel[profile.role]} />
          <Metric icon={Users} label="협업" value={profile.role === "trainee" ? "팀 공유 코드" : `진행 중 ${activeSessions?.length ?? 0}개 세션`} />
        </section>
      </div>
    </AppShell>
  );
}

function ActiveSessionsPanel({
  sessions,
  error,
  refreshing,
  onRefresh
}: {
  sessions?: ActiveTrainingSessionSummary[];
  error: string;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
}) {
  return (
    <section className="mt-7 border-y border-slate-200 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold">진행 중인 공유 훈련</h2>
          <p className="mt-1 text-[11px] text-slate-500">종료된 세션은 훈련 기록에서 확인합니다. 목록은 15초마다 갱신됩니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            title="진행 중 훈련 새로고침"
            aria-label="진행 중 훈련 새로고침"
            disabled={refreshing}
            onClick={() => void onRefresh()}
            className="border border-slate-200 bg-white p-2 text-slate-600 disabled:opacity-40"
          >
            <RefreshCcw size={15} className={refreshing ? "animate-spin" : ""} />
          </button>
          <Link href="/training" className="inline-flex items-center gap-1 bg-ink px-3 py-2 text-[12px] font-bold text-white"><Plus size={14} /> 새 훈련</Link>
        </div>
      </div>
      {error ? <p className="mt-4 border border-red-200 bg-red-50 p-3 text-[12px] text-red-700">{error}</p> : null}
      {!sessions && !error ? (
        <p className="mt-4 border border-slate-200 bg-white p-4 text-[12px] text-slate-500">진행 중 훈련을 불러오는 중입니다.</p>
      ) : sessions?.length === 0 ? (
        <p className="mt-4 border border-dashed border-slate-300 bg-white p-5 text-[12px] text-slate-500">현재 진행 중인 훈련이 없습니다.</p>
      ) : sessions ? (
        <div className="mt-4 overflow-x-auto border border-slate-200 bg-white">
          <table className="w-full min-w-[940px] border-collapse text-left text-[11px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2">팀·공유 코드</th>
                <th className="px-3 py-2">강사</th>
                <th className="px-3 py-2">참여</th>
                <th className="px-3 py-2">진행도</th>
                <th className="px-3 py-2">시작</th>
                <th className="px-3 py-2">마지막 변경</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.code} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-3"><strong className="block text-[13px]">{session.teamName}</strong><span className="mt-1 block text-slate-500">{session.code} · {session.mode}</span></td>
                  <td className="px-3 py-3">{session.instructorName}</td>
                  <td className="px-3 py-3"><strong>{session.memberCount}명</strong><span className="mt-1 block text-slate-500">교육생 {session.traineeCount}명</span></td>
                  <td className="px-3 py-3"><span className="block">카드 {session.revealedCards}/{session.totalCards}</span><span className="block text-slate-500">등록 {session.registeredEvacuees}명 · 이벤트 {session.handledEvents}/{session.totalEvents}</span></td>
                  <td className="px-3 py-3">{formatDateTime(session.startedAt)}</td>
                  <td className="px-3 py-3">{formatDateTime(session.updatedAt)}</td>
                  <td className="px-3 py-3 text-right"><Link href={`/training?code=${encodeURIComponent(session.code)}`} className="inline-flex items-center gap-1 bg-tealops px-3 py-2 font-bold text-white">입장 <ArrowRight size={13} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function Metric({ icon: Icon, label, value }: { icon: typeof Building2; label: string; value: string }) {
  return <div className="flex items-center gap-3 border-t border-slate-300 py-3"><Icon size={17} className="text-tealops" /><span><span className="block text-[11px] text-slate-500">{label}</span><strong className="text-[13px]">{value}</strong></span></div>;
}
