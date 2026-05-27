"use client";

import { Brain, ClipboardCheck, RotateCcw, Save, Send, SquareCheckBig } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { CardDeckPanel } from "@/components/cards/CardDeckPanel";
import { TrainingMap } from "@/components/map/TrainingMap";
import { EvacueeLedger } from "@/components/ledger/EvacueeLedger";
import { ComplaintLedger } from "@/components/ledger/ComplaintLedger";
import { RuleWarnings } from "@/components/feedback/RuleWarnings";
import { ScorePanel } from "@/components/feedback/ScorePanel";
import { buildDeck, nextCard } from "@/domain/deck";
import { validateSession } from "@/domain/ruleEngine";
import { scoreSession } from "@/domain/scoring";
import type {
  AiCoachResponse,
} from "@/lib/aiClient";
import { createId } from "@/lib/id";
import { clearSession, loadSession, saveSession } from "@/lib/storage";
import type {
  ComplaintLog,
  DecisionLog,
  EventCard,
  EvacueePersonCard,
  Household,
  MapSpace,
  ResourcePlacement,
  Role,
  TrainingSession,
  TrainingSettings
} from "@/domain/types";

type RightTab = "evacuees" | "complaints" | "warnings" | "logs" | "memo";

const rightTabs: Array<[RightTab, string]> = [
  ["evacuees", "이재민 현황"],
  ["complaints", "불편 대장"],
  ["warnings", "운영 검증"],
  ["logs", "의사결정 로그"],
  ["memo", "교관 메모"]
];

export default function TrainingPage() {
  const router = useRouter();
  const [session, setSession] = useState<TrainingSession | undefined>();
  const [seed, setSeed] = useState<{ events: EventCard[]; evacuees: EvacueePersonCard[]; households: Household[]; mapSpaces: MapSpace[] }>();
  const [tab, setTab] = useState<RightTab>("evacuees");
  const [coach, setCoach] = useState<AiCoachResponse | undefined>();

  useEffect(() => {
    async function loadSeed() {
      const [events, evacuees, households, mapSpaces] = await Promise.all([
        fetch("/seed/events.json").then((response) => response.json()),
        fetch("/seed/evacueeCards.json").then((response) => response.json()),
        fetch("/seed/households.json").then((response) => response.json()),
        fetch("/seed/mapSpaces.json").then((response) => response.json())
      ]);
      setSeed({ events, evacuees, households, mapSpaces });
      setSession(loadSession());
    }
    loadSeed();
  }, []);

  useEffect(() => {
    if (session) saveSession(session);
  }, [session]);

  const warnings = useMemo(() => (session ? validateSession(session) : []), [session]);
  const score = useMemo(() => (session ? scoreSession(session) : undefined), [session]);

  const appendLog = (current: TrainingSession, actionType: DecisionLog["actionType"], summary: string, payload: unknown = {}): TrainingSession => ({
    ...current,
    decisionLogs: [
      ...current.decisionLogs,
      {
        id: createId("log"),
        at: new Date().toISOString(),
        actor: current.settings.actorName,
        actionType,
        summary,
        payload
      }
    ]
  });

  function startTraining(settings: Omit<TrainingSettings, "startedAt">) {
    if (!seed) return;
    const newSettings: TrainingSettings = { ...settings, startedAt: new Date().toISOString() };
    const deck = buildDeck(seed.evacuees, seed.events, settings.deckMode);
    const next: TrainingSession = {
      settings: newSettings,
      deck,
      revealedDeckNos: [],
      registeredDeckNos: [],
      households: seed.households,
      evacueeCards: seed.evacuees,
      events: seed.events,
      mapSpaces: seed.mapSpaces,
      placements: [],
      resources: [],
      complaints: [],
      decisionLogs: [],
      instructorMemo: "",
      reflection: ""
    };
    setSession(appendLog(next, "VALIDATE", "훈련 세션을 시작했습니다.", newSettings));
  }

  function resetTraining() {
    clearSession();
    setSession(undefined);
    setCoach(undefined);
  }

  function drawCard() {
    if (!session) return;
    const card = nextCard(session.deck, session.revealedDeckNos);
    if (!card) return;
    setSession((current) => {
      if (!current) return current;
      let nextSession: TrainingSession = { ...current, revealedDeckNos: [...current.revealedDeckNos, card.deckNo] };
      if (card.type === "event") {
        const exists = nextSession.complaints.some((log) => log.eventDeckNo === card.deckNo);
        if (!exists) {
          nextSession = {
            ...nextSession,
            complaints: [
              ...nextSession.complaints,
              {
                id: createId("complaint"),
                eventDeckNo: card.deckNo,
                receivedAt: new Date().toISOString(),
                content: card.suggestedLedgerText ?? card.content,
                assignee: "",
                result: "",
                status: "접수",
                relatedResourceIds: []
              }
            ]
          };
        }
      }
      return appendLog(nextSession, "DRAW_CARD", `${card.type === "event" ? "이벤트" : "이재민"} 카드 ${card.deckNo}번을 공개했습니다.`, card);
    });
  }

  function registerEvacuee(deckNo: number) {
    if (!session || session.registeredDeckNos.includes(deckNo)) return;
    const card = session.evacueeCards.find((item) => item.deckNo === deckNo);
    if (!card) return;
    setSession((current) => {
      if (!current) return current;
      const registeredDeckNos = [...current.registeredDeckNos, deckNo];
      const households = current.households.map((household) => {
        if (household.householdNo !== card.householdNo) return household;
        const registeredCount = household.memberDeckNos.filter((item) => registeredDeckNos.includes(item)).length;
        const registrationStatus: Household["registrationStatus"] =
          registeredCount === household.memberCount ? "registered" : "partial";
        return {
          ...household,
          registrationStatus
        };
      });
      return appendLog({ ...current, registeredDeckNos, households }, "REGISTER_EVACUEE", `카드 ${deckNo}번을 이재민 현황에 등록했습니다.`, card);
    });
  }

  function placeTarget(targetType: "person" | "household" | "resource", targetId: string, spaceId: string) {
    if (!session) return;
    setSession((current) => {
      if (!current) return current;
      const placement = {
        id: createId("placement"),
        targetType,
        targetId,
        spaceId,
        createdAt: new Date().toISOString()
      };
      const placements = [...current.placements.filter((item) => !(item.targetType === targetType && item.targetId === targetId)), placement];
      const households = targetType === "household"
        ? current.households.map((household) => household.householdNo === Number(targetId) ? { ...household, placedSpaceId: spaceId } : household)
        : current.households;
      return appendLog({ ...current, placements, households }, targetType === "resource" ? "ADD_RESOURCE" : "PLACE_CARD", `${targetType === "household" ? `${targetId}세대` : `카드 ${targetId}`}를 지도 공간에 배치했습니다.`, placement);
    });
  }

  function addResource(resourceType: ResourcePlacement["resourceType"], spaceId: string) {
    if (!session) return;
    setSession((current) => {
      if (!current) return current;
      const resource: ResourcePlacement = { id: createId("resource"), resourceType, spaceId, createdAt: new Date().toISOString() };
      return appendLog({ ...current, resources: [...current.resources, resource] }, "ADD_RESOURCE", `${resourceType} 자원을 배치했습니다.`, resource);
    });
  }

  function updateComplaint(id: string, patch: Partial<ComplaintLog>) {
    setSession((current) => {
      if (!current) return current;
      const complaints = current.complaints.map((log) => (log.id === id ? { ...log, ...patch } : log));
      return appendLog({ ...current, complaints }, "HANDLE_EVENT", "불편 접수·처리 대장을 수정했습니다.", { id, patch });
    });
  }

  async function callCoach() {
    if (!session) return;
    const response = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session, warnings })
    });
    setCoach(await response.json());
  }

  function finishTraining() {
    if (!session) return;
    setSession((current) => {
      if (!current) return current;
      return appendLog({ ...current, completedAt: new Date().toISOString() }, "AAR", "훈련을 종료하고 AAR을 생성했습니다.");
    });
    setTimeout(() => router.push("/aar"), 50);
  }

  if (!seed) {
    return (
      <AppShell title="Web-HUG 훈련" subtitle="seed data 로딩 중">
        <div className="p-6 text-[14px]">훈련 데이터를 불러오는 중입니다.</div>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <AppShell title="Web-HUG 훈련 시작" subtitle="팀명과 운영 조건을 입력하세요">
        <StartForm onStart={startTraining} />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Web-HUG 실습"
      subtitle={`${session.settings.teamName} · ${session.settings.mode} · ${session.settings.areaStandard === "initial" ? "초기 2.6㎡" : "복구기 3.6㎡"}`}
      actions={
        <div className="ml-2 flex flex-wrap gap-2">
          <button onClick={callCoach} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold">
            <Brain size={14} /> AI 코치
          </button>
          <button onClick={finishTraining} className="inline-flex items-center gap-1 rounded-md bg-tealops px-3 py-2 text-[12px] font-bold text-white">
            <SquareCheckBig size={14} /> 훈련 종료
          </button>
          <button onClick={resetTraining} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold">
            <RotateCcw size={14} /> 새로 시작
          </button>
        </div>
      }
    >
      <div className="grid min-h-[calc(100vh-64px)] grid-cols-1 gap-3 p-3 lg:grid-cols-[300px_minmax(520px,1fr)_420px] lg:h-[calc(100vh-64px)]">
        <CardDeckPanel deck={session.deck} revealedDeckNos={session.revealedDeckNos} registeredDeckNos={session.registeredDeckNos} onDraw={drawCard} onRegister={registerEvacuee} />
        <TrainingMap
          mapSpaces={session.mapSpaces}
          placements={session.placements}
          households={session.households}
          evacuees={session.evacueeCards}
          resources={session.resources}
          areaStandard={session.settings.areaStandard}
          onPlace={placeTarget}
          onAddResource={addResource}
        />
        <aside className="flex min-h-0 flex-col rounded-md border border-slate-200 bg-white shadow-panel">
          <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2">
            {rightTabs.map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`rounded px-2 py-1 text-[12px] font-semibold ${tab === id ? "bg-ink text-white" : "hover:bg-slate-100"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 p-3">
            {tab === "evacuees" ? (
              <EvacueeLedger
                households={session.households}
                evacuees={session.evacueeCards}
                revealedDeckNos={session.revealedDeckNos}
                registeredDeckNos={session.registeredDeckNos}
                mapSpaces={session.mapSpaces}
              />
            ) : null}
            {tab === "complaints" ? <ComplaintLedger complaints={session.complaints} mapSpaces={session.mapSpaces} onUpdate={updateComplaint} /> : null}
            {tab === "warnings" ? (
              <div className="grid h-full grid-rows-[auto_1fr] gap-3">
                {score ? <ScorePanel score={score} /> : null}
                <RuleWarnings warnings={warnings} />
              </div>
            ) : null}
            {tab === "logs" ? <DecisionLogPanel logs={session.decisionLogs} /> : null}
            {tab === "memo" ? (
              <MemoPanel
                memo={session.instructorMemo}
                reflection={session.reflection}
                coach={coach}
                onMemo={(value) => setSession((current) => current ? { ...current, instructorMemo: value } : current)}
                onReflection={(value) => setSession((current) => current ? { ...current, reflection: value } : current)}
                onCoach={callCoach}
              />
            ) : null}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

function StartForm({ onStart }: { onStart: (settings: Omit<TrainingSettings, "startedAt">) => void }) {
  const [teamName, setTeamName] = useState("1조");
  const [actorName, setActorName] = useState("훈련자");
  const [role, setRole] = useState<Role>("trainee");
  const [mode, setMode] = useState<TrainingSettings["mode"]>("기본");
  const [areaStandard, setAreaStandard] = useState<TrainingSettings["areaStandard"]>("initial");
  const [deckMode, setDeckMode] = useState<TrainingSettings["deckMode"]>("integrated");
  const [durationMinutes, setDurationMinutes] = useState(90);
  return (
    <section className="mx-auto max-w-3xl px-5 py-8">
      <div className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
        <h2 className="text-[20px] font-bold">새 훈련 시작</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="팀명"><input className="w-full rounded-md border border-slate-300 p-2" value={teamName} onChange={(event) => setTeamName(event.target.value)} /></Field>
          <Field label="교관명 또는 훈련자명"><input className="w-full rounded-md border border-slate-300 p-2" value={actorName} onChange={(event) => setActorName(event.target.value)} /></Field>
          <Field label="역할"><select className="w-full rounded-md border border-slate-300 p-2" value={role} onChange={(event) => setRole(event.target.value as Role)}><option value="trainee">훈련자</option><option value="instructor">교관</option><option value="admin">관리자</option></select></Field>
          <Field label="훈련 모드"><select className="w-full rounded-md border border-slate-300 p-2" value={mode} onChange={(event) => setMode(event.target.value as TrainingSettings["mode"])}><option>기본</option><option>평가</option><option>자유연습</option></select></Field>
          <Field label="수용면적 기준"><select className="w-full rounded-md border border-slate-300 p-2" value={areaStandard} onChange={(event) => setAreaStandard(event.target.value as TrainingSettings["areaStandard"])}><option value="initial">초기 2.6㎡</option><option value="recovery">복구기 3.6㎡</option></select></Field>
          <Field label="카드 공개 방식"><select className="w-full rounded-md border border-slate-300 p-2" value={deckMode} onChange={(event) => setDeckMode(event.target.value as TrainingSettings["deckMode"])}><option value="integrated">통합덱 순차</option><option value="evacuees-first">세대카드 우선</option><option value="manual-events">이벤트 수동</option></select></Field>
          <Field label="제한시간"><input type="number" min={10} className="w-full rounded-md border border-slate-300 p-2" value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} /></Field>
        </div>
        <button onClick={() => onStart({ teamName, actorName, role, mode, areaStandard, deckMode, durationMinutes })} className="mt-6 inline-flex items-center gap-2 rounded-md bg-tealops px-4 py-3 text-[14px] font-bold text-white">
          <Save size={16} /> 훈련 세션 생성
        </button>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="text-[13px] font-bold text-slate-700">{label}<div className="mt-1 font-normal">{children}</div></label>;
}

function DecisionLogPanel({ logs }: { logs: DecisionLog[] }) {
  return (
    <div className="thin-scrollbar h-full overflow-auto space-y-2">
      {logs.slice().reverse().map((log) => (
        <div key={log.id} className="rounded-md border border-slate-200 bg-slate-50 p-2 text-[12px]">
          <p className="font-bold">{log.summary}</p>
          <p className="mt-1 text-[11px] text-slate-500">{new Date(log.at).toLocaleString("ko-KR")} · {log.actor} · {log.actionType}</p>
        </div>
      ))}
    </div>
  );
}

function MemoPanel({
  memo,
  reflection,
  coach,
  onMemo,
  onReflection,
  onCoach
}: {
  memo: string;
  reflection: string;
  coach?: AiCoachResponse;
  onMemo: (value: string) => void;
  onReflection: (value: string) => void;
  onCoach: () => void;
}) {
  return (
    <div className="thin-scrollbar h-full overflow-auto space-y-3">
      <label className="block text-[12px] font-bold">교관 메모<textarea className="mt-1 h-28 w-full rounded-md border border-slate-200 p-2 font-normal" value={memo} onChange={(event) => onMemo(event.target.value)} /></label>
      <label className="block text-[12px] font-bold">훈련자 성찰<textarea className="mt-1 h-28 w-full rounded-md border border-slate-200 p-2 font-normal" value={reflection} onChange={(event) => onReflection(event.target.value)} /></label>
      <button onClick={onCoach} className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-[12px] font-bold text-white"><Send size={14} /> AI 코치 호출</button>
      {coach ? (
        <div className="rounded-md border border-teal-200 bg-teal-50 p-3 text-[12px] leading-5">
          <p className="font-bold">{coach.summary}</p>
          <p className="mt-2 font-bold">권장 다음 행동</p>
          {coach.recommendedNextActions.map((item) => <p key={item}>- {item}</p>)}
          <p className="mt-2 font-bold">질문</p>
          {coach.questionsForTrainees.map((item) => <p key={item}>- {item}</p>)}
        </div>
      ) : null}
    </div>
  );
}
