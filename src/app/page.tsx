import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { OrientationVideo } from "@/components/intro/OrientationVideo";
import { TrainingPrinciplesPdf } from "@/components/intro/TrainingPrinciplesPdf";

export default function HomePage() {
  return (
    <AppShell title="임시주거시설운영 도상훈련" subtitle="Web-HUG">
      <section className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className="max-w-2xl text-[36px] font-bold leading-tight tracking-normal text-ink">임시주거시설운영 도상훈련</h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-slate-600">
            훈련 오리엔테이션 영상을 시청해주세요.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/training" className="rounded-md bg-tealops px-4 py-3 text-[14px] font-bold text-white">새 훈련 시작</Link>
            <Link href="/training?load=1" className="rounded-md border border-slate-300 bg-white px-4 py-3 text-[14px] font-bold text-slate-700">저장된 훈련 불러오기</Link>
            <Link href="/admin" className="rounded-md border border-slate-300 bg-white px-4 py-3 text-[14px] font-bold text-slate-700">관리자 데이터 편집</Link>
          </div>
        </div>
        <div className="space-y-5">
          <div className="rounded-md border border-slate-200 bg-white p-4 shadow-panel">
            <OrientationVideo />
          </div>
          <div className="rounded-md border border-slate-200 bg-white p-4 shadow-panel">
            <TrainingPrinciplesPdf />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
