"use client";

import Link from "next/link";
import { Brain, ClipboardList, Database, History, Home, LayoutDashboard, LogIn, LogOut, MapPinned, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { roleLabel } from "@/domain/auth";
import { useAuth } from "@/providers/AuthProvider";

export function AppShell({
  title,
  subtitle,
  children,
  actions
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  return (
    <main className="min-h-screen bg-[#f6f8f8]">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-tealops text-white">
            <MapPinned size={20} aria-hidden />
          </div>
          <div>
            <h1 className="text-[18px] font-bold leading-6 text-ink">{title}</h1>
            {subtitle ? <p className="text-[12px] leading-4 text-slate-500">{subtitle}</p> : null}
          </div>
        </div>
        <nav className="flex flex-wrap items-center justify-end gap-2 text-[13px]">
          <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/">
            <Home size={15} /> 홈
          </Link>
          {profile ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/dashboard"><LayoutDashboard size={15} /> 대시보드</Link> : null}
          {profile ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/training"><ClipboardList size={15} /> 훈련</Link> : null}
          {profile ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/aar"><Brain size={15} /> AAR</Link> : null}
          {profile && profile.role !== "trainee" ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/history"><History size={15} /> 기록</Link> : null}
          {profile?.role === "admin" ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/admin"><Database size={15} /> 데이터</Link> : null}
          {profile?.role === "admin" ? <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/admin/accounts"><Users size={15} /> 계정</Link> : null}
          {profile ? <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600">{profile.displayName} · {roleLabel[profile.role]}</span> : null}
          {actions}
          {profile ? (
            <button onClick={async () => { await signOut(); router.push("/login"); }} className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100"><LogOut size={15} /> 로그아웃</button>
          ) : <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/login"><LogIn size={15} /> 로그인</Link>}
        </nav>
      </header>
      {children}
    </main>
  );
}
