"use client";

import { LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/providers/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { profile, loading, backend, signIn } = useAuth();
  const [username, setUsername] = useState(backend === "local-demo" ? "admin" : "");
  const [password, setPassword] = useState(backend === "local-demo" ? "admin1234" : "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!loading && profile) router.replace("/dashboard");
  }, [loading, profile, router]);

  return (
    <AppShell title="Web-HUG 로그인" subtitle={backend === "supabase" ? "실시간 협업 계정" : "로컬 데모 계정"}>
      <section className="mx-auto grid max-w-5xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="border-y border-slate-200 py-7">
          <h2 className="text-[26px] font-bold">임시주거시설운영 도상훈련</h2>
          <p className="mt-3 max-w-xl text-[14px] leading-7 text-slate-600">계정 권한과 세부 역할에 따라 훈련 메뉴가 구성되고, 같은 공유 코드로 입장한 팀의 기록과 배치가 실시간으로 동기화됩니다.</p>
          {backend === "local-demo" ? (
            <div className="mt-7 overflow-hidden border border-slate-200 bg-white text-[12px]">
              <div className="grid grid-cols-3 bg-slate-100 px-3 py-2 font-bold"><span>권한</span><span>아이디</span><span>비밀번호</span></div>
              {[["관리자", "admin", "admin1234"], ["강사", "instructor", "instructor1234"], ["교육생", "trainee1~4", "trainee1234"]].map((row) => <div key={row[0]} className="grid grid-cols-3 border-t border-slate-200 px-3 py-2"><span>{row[0]}</span><span>{row[1]}</span><span>{row[2]}</span></div>)}
            </div>
          ) : null}
        </div>
        <form
          className="border border-slate-200 bg-white p-5 shadow-panel"
          onSubmit={async (event) => {
            event.preventDefault();
            setSubmitting(true);
            setError("");
            try {
              await signIn(username, password);
              router.replace("/dashboard");
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : "로그인에 실패했습니다.");
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <h2 className="text-[18px] font-bold">계정 로그인</h2>
          <label className="mt-5 block text-[12px] font-bold">아이디<input autoComplete="username" className="mt-1 w-full border border-slate-300 px-3 py-2.5 font-normal" value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
          <label className="mt-4 block text-[12px] font-bold">비밀번호<input type="password" autoComplete="current-password" className="mt-1 w-full border border-slate-300 px-3 py-2.5 font-normal" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error ? <p className="mt-3 border border-red-200 bg-red-50 p-2 text-[12px] text-red-700">{error}</p> : null}
          <button disabled={submitting} className="mt-5 inline-flex w-full items-center justify-center gap-2 bg-ink px-4 py-3 text-[13px] font-bold text-white disabled:bg-slate-400"><LogIn size={15} /> {submitting ? "로그인 중" : "로그인"}</button>
        </form>
      </section>
    </AppShell>
  );
}
