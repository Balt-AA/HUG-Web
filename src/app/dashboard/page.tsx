"use client";

import { Building2, ClipboardList, Database, FileCheck2, History, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { AuthGate } from "@/components/auth/AuthGate";
import { AppShell } from "@/components/layout/AppShell";
import { roleLabel } from "@/domain/auth";
import { useAuth } from "@/providers/AuthProvider";

export default function DashboardPage() {
  return <AuthGate><Dashboard /></AuthGate>;
}

function Dashboard() {
  const { profile } = useAuth();
  if (!profile) return null;
  const links = [
    { href: "/training", label: "공유 훈련", description: profile.role === "trainee" ? "배정 역할에 맞는 훈련 메뉴" : "전체 훈련 현황과 운영 메뉴", icon: ClipboardList, visible: true },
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
            <p className="mt-2 text-[13px] text-slate-500">동기화 모드: 로컬 서버 실시간 협업</p>
          </div>
          <div className="border-l-4 border-tealops bg-white px-4 py-3 text-[12px] leading-6">
            <p className="font-bold">세부 역할</p>
            {profile.role !== "trainee" ? <p>{profile.role === "admin" ? "강사 전체 권한 + 관리자 기능" : "전체 훈련 현황·메뉴"}</p> : profile.detailedRoles.length ? profile.detailedRoles.map((role) => <p key={role}>{role}</p>) : <p>훈련 입장 시 세부 역할 선택</p>}
          </div>
        </section>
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
          <Metric icon={Users} label="협업" value="팀 공유 코드" />
        </section>
      </div>
    </AppShell>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Building2; label: string; value: string }) {
  return <div className="flex items-center gap-3 border-t border-slate-300 py-3"><Icon size={17} className="text-tealops" /><span><span className="block text-[11px] text-slate-500">{label}</span><strong className="text-[13px]">{value}</strong></span></div>;
}
