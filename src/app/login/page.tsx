"use client";

import { LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/providers/AuthProvider";

const usesPollingSync = process.env.NEXT_PUBLIC_WEBHUG_SYNC_MODE === "polling";

export default function LoginPage() {
  const router = useRouter();
  const { profile, loading, signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!loading && profile) router.replace("/dashboard");
  }, [loading, profile, router]);

  return (
    <AppShell title="Web-HUG 로그인" subtitle={usesPollingSync ? "클라우드 공유 훈련 계정" : "로컬 서버 실시간 협업 계정"}>
      <section className="mx-auto grid max-w-5xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="border-y border-slate-200 py-7">
          <h2 className="text-[26px] font-bold">임시주거시설운영 도상훈련</h2>
          <p className="mt-3 max-w-xl text-[14px] leading-7 text-slate-600">계정 권한과 세부 역할에 따라 훈련 메뉴가 구성되고, 같은 공유 코드로 입장한 팀의 기록과 배치가 실시간으로 동기화됩니다.</p>
          <p className="mt-7 border-l-4 border-tealops bg-white px-4 py-3 text-[12px] leading-6 text-slate-600">계정은 관리자가 발급합니다. {usesPollingSync ? "최초 관리자 비밀번호는 배포 환경에서 설정합니다." : "최초 관리자 비밀번호는 서버의 보안 파일에 한 번만 생성됩니다."}</p>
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
