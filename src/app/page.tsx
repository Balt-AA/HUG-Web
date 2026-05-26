import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  return (
    <AppShell title="Web-HUG" subtitle="AI 기반 임시주거시설 운영 도상훈련 웹 프로그램">
      <section className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className="max-w-2xl text-[36px] font-bold leading-tight tracking-normal text-ink">카드 기반 HUG 훈련을 웹에서 끝까지 진행합니다</h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-slate-600">
            세대카드와 이벤트카드를 순차 공개하고, 이재민 현황과 불편 접수·처리 대장을 작성하며, 2D 지도 위에 세대와 운영 자원을 배치합니다. 룰 기반 검증과 mock AI 코치가 API 키 없이도 동작합니다.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/training" className="rounded-md bg-tealops px-4 py-3 text-[14px] font-bold text-white">새 훈련 시작</Link>
            <Link href="/training?load=1" className="rounded-md border border-slate-300 bg-white px-4 py-3 text-[14px] font-bold text-slate-700">저장된 훈련 불러오기</Link>
            <Link href="/admin" className="rounded-md border border-slate-300 bg-white px-4 py-3 text-[14px] font-bold text-slate-700">관리자 데이터 편집</Link>
          </div>
        </div>
        <div className="rounded-md border border-slate-200 bg-white p-4 shadow-panel">
          <h3 className="text-[16px] font-bold">훈련 요소</h3>
          <div className="mt-3 grid gap-2 text-[13px] leading-6 text-slate-700">
            <p className="rounded bg-slate-50 p-3">통합 카드덱: 이재민 카드와 이벤트 카드를 deckNo 순서로 공개</p>
            <p className="rounded bg-slate-50 p-3">2D 지도: 학교 1~3층, 운동장, 체육관, 주차·물자·화장실 구역</p>
            <p className="rounded bg-slate-50 p-3">문서대장: 세대/개인 현황과 불편 접수·처리 대장</p>
            <p className="rounded bg-slate-50 p-3">검증/AAR: 수용면적, 금지구역, 취약자, 이벤트 처리 기준 점검</p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
