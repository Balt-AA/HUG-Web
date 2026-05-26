import Link from "next/link";
import { Brain, ClipboardList, Database, Home, MapPinned } from "lucide-react";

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
          <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/training">
            <ClipboardList size={15} /> 훈련
          </Link>
          <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/aar">
            <Brain size={15} /> AAR
          </Link>
          <Link className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100" href="/admin">
            <Database size={15} /> 관리자
          </Link>
          {actions}
        </nav>
      </header>
      {children}
    </main>
  );
}
