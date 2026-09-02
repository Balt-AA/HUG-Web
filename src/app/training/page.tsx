"use client";

import { Brain, Boxes, Building2, ClipboardList, FilePenLine, LandPlot, LogOut, Save, Send, SquareCheckBig, Warehouse, Wifi } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AuthGate } from "@/components/auth/AuthGate";
import { CardDeckPanel } from "@/components/cards/CardDeckPanel";
import { TrainingMap } from "@/components/map/TrainingMap";
import { Overall3DMap } from "@/components/map/Overall3DMap";
import { GymPlanner } from "@/components/map/GymPlanner";
import { OutdoorPlanner } from "@/components/map/OutdoorPlanner";
import { EvacueeLedger } from "@/components/ledger/EvacueeLedger";
import { ComplaintLedger } from "@/components/ledger/ComplaintLedger";
import { RuleWarnings } from "@/components/feedback/RuleWarnings";
import { ScorePanel } from "@/components/feedback/ScorePanel";
import { buildDeck, nextCard, restoreDeckOrder } from "@/domain/deck";
import { getResourceFootprint } from "@/domain/resources";
import { validateSession } from "@/domain/ruleEngine";
import { scoreSession } from "@/domain/scoring";
import { applySessionCommand, type SessionCommand } from "@/domain/sessionCommands";
import type {
  AiCoachResponse,
} from "@/lib/aiClient";
import { createId } from "@/lib/id";
import { clearSession, loadSession, saveSession } from "@/lib/storage";
import { createSharedSession, fetchSharedSession, sendSessionCommand, subscribeSharedSession, usesPollingSync } from "@/lib/sharedSession";
import { useAuth } from "@/providers/AuthProvider";
import { roleLabel, type UserProfile } from "@/domain/auth";
import { addDefaultEventPlacementHintsToAll } from "@/data/eventPlacementHints";
import type {
  ComplaintLog,
  CustomGymZone,
  DecisionLog,
  EventCard,
  EvacueePersonCard,
  EvacueeRegistrationEntry,
  Household,
  MapSpace,
  ResourcePlacement,
  ResourceType,
  TrainingSession,
  TrainingSettings
} from "@/domain/types";

type RightTab = "warnings" | "logs" | "memo";
type WorkspaceTab = "overall" | "school" | "gym" | "outdoor" | "evacuees" | "complaints";

const rightTabs: Array<[RightTab, string]> = [
  ["warnings", "운영 검증"],
  ["logs", "의사결정 로그"],
  ["memo", "교관 메모"]
];

const workspaceTabs = [
  ["overall", "전체도면", Boxes],
  ["school", "학교층별 도면", Building2],
  ["gym", "체육관 도면", Warehouse],
  ["outdoor", "운동장 도면", LandPlot],
  ["evacuees", "이재민 등록현황", ClipboardList],
  ["complaints", "불편접수처리대장", FilePenLine]
] as const;

type SeedData = { events: EventCard[]; evacuees: EvacueePersonCard[]; households: Household[]; mapSpaces: MapSpace[] };

function normalizeSession(stored: TrainingSession, seed: SeedData): TrainingSession {
  const validDeckNos = new Set<number>([...seed.evacuees, ...seed.events].map((card) => card.deckNo));
  const resourceRename: Record<string, ResourceType> = {
    임시화장실: "화장실(일반인용)", 샤워부스: "샤워실", 물자보관소: "구호물자 보관장소", 게시판: "정보게시판", 접수처: "접수대",
    휴게실: "공용 휴게실", 쓰레기장: "쓰레기 분리수거장", 임시전화: "공용 전화기", 임시우편소: "우편소", 메일박스: "우편소"
  };
  const settings = { ...stored.settings, detailedRoles: stored.settings.detailedRoles ?? [] };
  const deck = restoreDeckOrder(stored.deck, seed.evacuees, seed.events, settings.deckMode);
  return {
    ...stored,
    settings,
    deck,
    revealedDeckNos: stored.revealedDeckNos.filter((deckNo) => validDeckNos.has(deckNo)),
    registeredDeckNos: stored.registeredDeckNos.filter((deckNo) => seed.evacuees.some((card) => card.deckNo === deckNo)),
    households: seed.households.map((household) => ({ ...household, ...stored.households.find((item) => item.householdNo === household.householdNo), memberDeckNos: household.memberDeckNos, memberCount: household.memberCount })),
    evacueeCards: seed.evacuees,
    events: seed.events,
    mapSpaces: stored.mapSpaces?.length ? stored.mapSpaces : seed.mapSpaces,
    resources: (stored.resources ?? []).map((resource) => ({ ...resource, resourceType: resourceRename[resource.resourceType] ?? resource.resourceType })) as ResourcePlacement[],
    registrations: stored.registrations ?? [],
    customGymZones: stored.customGymZones ?? [],
    complaints: stored.complaints ?? [],
    decisionLogs: stored.decisionLogs ?? []
  };
}

export default function TrainingPage() {
  return <AuthGate><TrainingWorkspace /></AuthGate>;
}

function TrainingWorkspace() {
  const router = useRouter();
  const { profile } = useAuth();
  const [session, setSession] = useState<TrainingSession | undefined>();
  const [seed, setSeed] = useState<SeedData>();
  const [tab, setTab] = useState<RightTab>("warnings");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("overall");
  const [coach, setCoach] = useState<AiCoachResponse | undefined>();
  const [syncStatus, setSyncStatus] = useState<"syncing" | "synced" | "error">("syncing");
  const [joinError, setJoinError] = useState("");
  const [participants, setParticipants] = useState<UserProfile[]>([]);
  const [focusRegistrationId, setFocusRegistrationId] = useState<string>();
  const [focusComplaintId, setFocusComplaintId] = useState<string>();
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>();
  const [pendingResource, setPendingResource] = useState<{ resourceType: ResourceType; sourceEventDeckNo?: number }>();
  const pendingCommands = useRef(new Set<string>());
  const nonOptimisticCommands = useRef(new Set<string>());
  const clearRegistrationFocus = useCallback(() => setFocusRegistrationId(undefined), []);
  const clearComplaintFocus = useCallback(() => setFocusComplaintId(undefined), []);

  useEffect(() => {
    async function loadSeed() {
      const [events, evacuees, households, mapSpaces] = await Promise.all([
        fetch("/seed/events.json").then((response) => response.json()),
        fetch("/seed/evacueeCards.json").then((response) => response.json()),
        fetch("/seed/households.json").then((response) => response.json()),
        fetch("/seed/mapSpaces.json").then((response) => response.json())
      ]) as [EventCard[], EvacueePersonCard[], Household[], MapSpace[]];
      const nextSeed = { events: addDefaultEventPlacementHintsToAll(events), evacuees, households, mapSpaces };
      setSeed(nextSeed);
      const requestedCode = new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase();
      if (requestedCode) {
        try {
          const remote = await fetchSharedSession(requestedCode);
          if (!remote) {
            setJoinError("해당 공유 코드의 훈련 세션을 찾을 수 없습니다.");
            setSession(undefined);
            return;
          }
          setSession(normalizeSession(remote, nextSeed));
          setSyncStatus("synced");
        } catch (reason) {
          setJoinError(reason instanceof Error ? reason.message : "공유 세션에 입장하지 못했습니다.");
          setSession(undefined);
        }
        return;
      }
      const stored = loadSession();
      if (!stored) {
        setSession(undefined);
        return;
      }
      let nextSession = normalizeSession(stored, nextSeed);
      if (nextSession.settings.sharedCode) {
        try {
          const remote = await fetchSharedSession(nextSession.settings.sharedCode);
          if (remote) nextSession = normalizeSession(remote, nextSeed);
        } catch {
          setSyncStatus("error");
        }
      }
      setSession(nextSession);
    }
    loadSeed();
  }, []);

  useEffect(() => {
    if (!session) return;
    saveSession(session);
  }, [session]);

  useEffect(() => {
    const code = session?.settings.sharedCode;
    if (!code || !seed || !profile) return;
    return subscribeSharedSession(code, {
      onEvent: (event) => {
        if (pendingCommands.current.delete(event.command.id)) {
          if (nonOptimisticCommands.current.delete(event.command.id)) {
            setSession((current) => current ? applySessionCommand(current, event.command, event.actor) : current);
          }
          setSyncStatus("synced");
          return;
        }
        setSession((current) => current ? applySessionCommand(current, event.command, event.actor) : current);
      },
      onPresence: setParticipants,
      onStatus: (status) => setSyncStatus(status === "connected" ? "synced" : status === "error" ? "error" : "syncing"),
      onError: setJoinError
    });
  }, [profile, seed, session?.settings.sharedCode]);

  const warnings = useMemo(() => (session ? validateSession(session) : []), [session]);
  const score = useMemo(() => (session ? scoreSession(session) : undefined), [session]);
  const hasPlacementRole = profile?.role !== "trainee" || profile.detailedRoles.some((role) => role.startsWith("세대"));
  const hasEventRole = profile?.role !== "trainee" || profile.detailedRoles.some((role) => role.startsWith("이벤트"));
  const availableWorkspaceTabs = useMemo(() => workspaceTabs.filter(([id]) => {
    if (profile?.role !== "trainee") return true;
    if (id === "overall") return true;
    if (["school", "gym", "outdoor"].includes(id)) return hasPlacementRole || hasEventRole;
    if (id === "evacuees") return hasPlacementRole;
    if (id === "complaints") return hasEventRole;
    return false;
  }), [hasEventRole, hasPlacementRole, profile?.role]);
  const availableRightTabs = profile?.role === "trainee" ? rightTabs.filter(([id]) => id !== "memo") : rightTabs;

  useEffect(() => {
    if (!availableWorkspaceTabs.some(([id]) => id === workspaceTab)) setWorkspaceTab("overall");
    if (!availableRightTabs.some(([id]) => id === tab)) setTab("warnings");
  }, [availableRightTabs, availableWorkspaceTabs, tab, workspaceTab]);

  function newCommand(type: SessionCommand["type"], payload: SessionCommand["payload"]): SessionCommand {
    return { id: createId("command"), at: new Date().toISOString(), type, payload } as SessionCommand;
  }

  async function dispatchCommand(command: SessionCommand, options?: { optimistic?: boolean }) {
    const code = session?.settings.sharedCode;
    if (!session || !profile || !code) return false;
    const optimistic = options?.optimistic !== false;
    pendingCommands.current.add(command.id);
    if (!optimistic) nonOptimisticCommands.current.add(command.id);
    else setSession((current) => current ? applySessionCommand(current, command, profile.displayName) : current);
    setSyncStatus("syncing");
    try {
      await sendSessionCommand(code, command);
      if (nonOptimisticCommands.current.delete(command.id)) {
        setSession((current) => current ? applySessionCommand(current, command, profile.displayName) : current);
      }
      setSyncStatus("synced");
      return true;
    } catch (reason) {
      pendingCommands.current.delete(command.id);
      nonOptimisticCommands.current.delete(command.id);
      setSyncStatus("error");
      setJoinError(reason instanceof Error ? reason.message : "훈련 변경을 저장하지 못했습니다.");
      try {
        const remote = await fetchSharedSession(code);
        if (remote && seed) setSession(normalizeSession(remote, seed));
      } catch { /* 연결 복구 시 최신 상태를 다시 받습니다. */ }
      return false;
    }
  }

  async function startTraining(settings: Omit<TrainingSettings, "startedAt">) {
    if (!seed || !profile) return;
    const newSettings: TrainingSettings = { ...settings, startedAt: new Date().toISOString() };
    const deck = buildDeck(seed.evacuees, seed.events, settings.deckMode);
    const startLog: DecisionLog = {
      id: createId("log"),
      at: newSettings.startedAt,
      actor: profile.displayName,
      actionType: "VALIDATE",
      summary: "훈련 세션을 시작했습니다.",
      payload: newSettings
    };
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
      registrations: [],
      customGymZones: [],
      complaints: [],
      decisionLogs: [startLog],
      instructorMemo: "",
      reflection: ""
    };
    setJoinError("");
    setSyncStatus("syncing");
    try {
      const created = await createSharedSession(next);
      setSession(normalizeSession(created, seed));
      setSyncStatus("synced");
      if (created.settings.sharedCode) router.replace(`/training?code=${encodeURIComponent(created.settings.sharedCode)}`);
    } catch (reason) {
      setSyncStatus("error");
      setJoinError(reason instanceof Error ? reason.message : "공유 훈련을 생성하지 못했습니다.");
    }
  }

  async function joinTraining(code: string) {
    if (!seed) return;
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      setJoinError("공유 코드를 입력하세요.");
      return;
    }
    setJoinError("");
    try {
      const remote = await fetchSharedSession(normalizedCode);
      if (!remote) {
        setJoinError("해당 공유 코드의 훈련 세션을 찾을 수 없습니다.");
        return;
      }
      setSession(normalizeSession(remote, seed));
      setSyncStatus("synced");
      router.replace(`/training?code=${encodeURIComponent(normalizedCode)}`);
    } catch (reason) {
      setJoinError(reason instanceof Error ? reason.message : "공유 세션에 입장하지 못했습니다.");
    }
  }

  function resetTraining() {
    clearSession();
    pendingCommands.current.clear();
    nonOptimisticCommands.current.clear();
    setSession(undefined);
    setCoach(undefined);
    setParticipants([]);
    setSelectedHouseholdId(undefined);
    setPendingResource(undefined);
    router.replace("/training");
  }

  function drawCard() {
    if (!session) return;
    const card = session.settings.deckMode === "manual-events"
      ? session.deck.find((item) => item.type === "evacuee" && !session.revealedDeckNos.includes(item.deckNo))
      : nextCard(session.deck, session.revealedDeckNos);
    if (!card) return;
    void dispatchCommand(newCommand("DRAW_CARD", { deckNo: card.deckNo }));
  }

  function drawManualEvent() {
    if (!session) return;
    const card = session.events.find((event) => !session.revealedDeckNos.includes(event.deckNo));
    if (!card) return;
    void dispatchCommand(newCommand("DRAW_CARD", { deckNo: card.deckNo }));
  }

  async function drawCardByNumber(deckNo: number) {
    if (!session || session.revealedDeckNos.includes(deckNo) || !session.deck.some((card) => card.deckNo === deckNo)) return false;
    return dispatchCommand(newCommand("DRAW_CARD", { deckNo }));
  }

  function registerEvacuee(deckNo: number) {
    if (!session || session.registrations.some((entry) => entry.deckNo === deckNo)) return;
    const card = session.evacueeCards.find((item) => item.deckNo === deckNo);
    if (!card) return;
    const registration: EvacueeRegistrationEntry = {
      id: createId("registration"),
      deckNo,
      householdNo: card.householdNo,
      personLabel: "",
      contact: "",
      address: "",
      evacuationReason: "",
      assignee: "",
      specialNotes: "",
      createdAt: new Date().toISOString()
    };
    setWorkspaceTab("evacuees");
    setFocusRegistrationId(registration.id);
    void dispatchCommand(newCommand("ADD_REGISTRATION", { registration }));
  }

  function addRegistration() {
    const registration: EvacueeRegistrationEntry = {
      id: createId("registration"), personLabel: "", contact: "", address: "", evacuationReason: "", assignee: "", specialNotes: "", createdAt: new Date().toISOString()
    };
    setFocusRegistrationId(registration.id);
    void dispatchCommand(newCommand("ADD_REGISTRATION", { registration }));
  }

  function updateRegistration(id: string, patch: Partial<EvacueeRegistrationEntry>) {
    return dispatchCommand(newCommand("UPDATE_REGISTRATION", { id, patch }), { optimistic: false });
  }

  function deleteRegistration(id: string) {
    void dispatchCommand(newCommand("DELETE_REGISTRATION", { id }));
  }

  function placeTarget(targetType: "person" | "household" | "resource", targetId: string, spaceId: string, position?: { x: number; y: number; zoneId?: string }) {
    if (!session) return;
    if (targetType === "resource") {
      if (targetId.startsWith("new:")) {
        const resourceType = targetId.slice(4) as ResourceType;
        const footprint = getResourceFootprint(resourceType);
        const resource: ResourcePlacement = { id: createId("resource"), resourceType, spaceId, x: position?.x, y: position?.y, ...footprint, createdAt: new Date().toISOString() };
        void dispatchCommand(newCommand("ADD_RESOURCE", { resource }));
      } else {
        void dispatchCommand(newCommand("MOVE_RESOURCE", { id: targetId, spaceId, x: position?.x, y: position?.y }));
      }
      return;
    }
    const placement = {
      id: createId("placement"), targetType, targetId, spaceId, x: position?.x, y: position?.y, zoneId: position?.zoneId, createdAt: new Date().toISOString()
    };
    void dispatchCommand(newCommand("UPSERT_PLACEMENT", { placement }));
    if (targetType === "household") setSelectedHouseholdId(undefined);
  }

  function selectHousehold(householdId?: string) {
    setSelectedHouseholdId(householdId);
    if (householdId) setPendingResource(undefined);
  }

  function selectResource(resourceType?: ResourceType) {
    setPendingResource(resourceType ? { resourceType } : undefined);
    if (resourceType) setSelectedHouseholdId(undefined);
  }

  function beginEventPlacement(resourceType: ResourceType, eventDeckNo: number, preferredWorkspace?: "school" | "gym" | "outdoor") {
    setPendingResource({ resourceType, sourceEventDeckNo: eventDeckNo });
    setSelectedHouseholdId(undefined);
    if (preferredWorkspace) setWorkspaceTab(preferredWorkspace);
  }

  function placePendingResource(spaceId: string, position?: { x: number; y: number }) {
    if (!pendingResource) return;
    const footprint = getResourceFootprint(pendingResource.resourceType);
    const resource: ResourcePlacement = {
      id: createId("resource"),
      resourceType: pendingResource.resourceType,
      sourceEventDeckNo: pendingResource.sourceEventDeckNo,
      spaceId,
      x: position?.x,
      y: position?.y,
      ...footprint,
      createdAt: new Date().toISOString()
    };
    void dispatchCommand(newCommand("ADD_RESOURCE", { resource }));
    setPendingResource(undefined);
  }

  function addGymZone(zone: Omit<CustomGymZone, "id">) {
    void dispatchCommand(newCommand("ADD_GYM_ZONE", { zone: { ...zone, id: createId("zone") } }));
  }

  function deleteGymZone(id: string) {
    void dispatchCommand(newCommand("DELETE_GYM_ZONE", { id }));
  }

  function moveGymItem(kind: "zone" | "resource" | "placement", id: string, position: { x: number; y: number; zoneId?: string }) {
    void dispatchCommand(newCommand("MOVE_GYM_ITEM", { kind, id, ...position }));
  }

  function removePlacement(id: string) {
    void dispatchCommand(newCommand("REMOVE_PLACEMENT", { id }));
  }

  function removeResource(id: string) {
    void dispatchCommand(newCommand("REMOVE_RESOURCE", { id }));
  }

  function updateComplaint(id: string, patch: Partial<ComplaintLog>) {
    return dispatchCommand(newCommand("UPDATE_COMPLAINT", { id, patch }), { optimistic: false });
  }

  function addComplaint(eventDeckNo?: number) {
    const complaint: ComplaintLog = {
      id: createId("complaint"), eventDeckNo, receivedAt: new Date().toISOString(), content: "", assignee: "", result: "", status: "접수", relatedResourceIds: []
    };
    setWorkspaceTab("complaints");
    setFocusComplaintId(complaint.id);
    void dispatchCommand(newCommand("ADD_COMPLAINT", { complaint }));
  }

  function deleteComplaint(id: string) {
    void dispatchCommand(newCommand("DELETE_COMPLAINT", { id }));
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

  async function finishTraining() {
    if (!session) return;
    if (!window.confirm("훈련을 종료할까요? 종료하면 평가표가 교육생에게 공개되고 훈련 기록이 저장됩니다.")) return;
    const command = newCommand("FINISH_TRAINING", { completedAt: new Date().toISOString() });
    const completed = profile ? applySessionCommand(session, command, profile.displayName) : session;
    if (await dispatchCommand(command)) {
      saveSession(completed);
      router.push("/aar");
    }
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
      <AppShell title="Web-HUG 공유 훈련" subtitle={`${profile?.displayName ?? "사용자"} · ${profile ? roleLabel[profile.role] : ""}`}>
        {profile ? <StartForm profile={profile} onStart={startTraining} onJoin={joinTraining} joinError={joinError} /> : null}
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Web-HUG 실습"
      subtitle={`${session.settings.teamName} · ${session.settings.mode} · 초기 2.6㎡${session.settings.sharedCode ? ` · 공유 ${session.settings.sharedCode}` : ""}`}
      actions={
        <div className="ml-2 flex flex-wrap gap-2">
          {session.settings.sharedCode ? <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-2 text-[11px] font-bold ${syncStatus === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}><Wifi size={13} /> {syncStatus === "syncing" ? "동기화 중" : syncStatus === "error" ? "동기화 오류" : usesPollingSync ? "클라우드 연결" : "실시간 연결"}</span> : null}
          {session.settings.sharedCode ? <span className="rounded-md border border-slate-200 bg-white px-2 py-2 text-[11px] font-bold" title={participants.map((member) => `${member.displayName}(${roleLabel[member.role]})`).join(", ")}>{usesPollingSync ? "참여" : "접속"} {participants.length}명</span> : null}
          {profile?.role !== "trainee" ? <button onClick={callCoach} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold">
            <Brain size={14} /> AI 코치
          </button> : null}
          {profile?.role !== "trainee" ? <button onClick={finishTraining} className="inline-flex items-center gap-1 rounded-md bg-tealops px-3 py-2 text-[12px] font-bold text-white">
            <SquareCheckBig size={14} /> 훈련 종료
          </button> : null}
          <button onClick={resetTraining} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-[12px] font-bold">
            <LogOut size={14} /> 세션 나가기
          </button>
        </div>
      }
    >
      <div className="grid min-h-[calc(100vh-64px)] grid-cols-1 gap-3 p-3 xl:h-[calc(100vh-64px)] xl:grid-cols-[280px_minmax(0,1fr)_330px]">
        <CardDeckPanel deck={session.deck} revealedDeckNos={session.revealedDeckNos} registeredDeckNos={session.registeredDeckNos} complaintDeckNos={session.complaints.flatMap((log) => log.eventDeckNo ? [log.eventDeckNo] : [])} deckMode={session.settings.deckMode} canDraw={profile?.role !== "trainee"} canRegister={hasPlacementRole} canCreateComplaint={hasEventRole} onDraw={drawCard} onDrawNumber={drawCardByNumber} onDrawEvent={drawManualEvent} onRegister={registerEvacuee} onCreateComplaint={(deckNo) => addComplaint(deckNo)} onBeginEventPlacement={beginEventPlacement} />
        <main className="flex min-h-0 flex-col gap-2">
          <div className="grid grid-cols-2 gap-1 border border-slate-200 bg-white p-1 shadow-panel sm:grid-cols-3 xl:grid-cols-6">
            {availableWorkspaceTabs.map(([id, label, Icon]) => (
              <button key={id} onClick={() => setWorkspaceTab(id)} className={`flex min-h-10 items-center justify-center gap-1 px-2 py-2 text-[11px] font-bold ${workspaceTab === id ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100"}`}><Icon size={14} /> {label}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            {workspaceTab === "overall" ? <Overall3DMap mapSpaces={session.mapSpaces} placements={session.placements} households={session.households} evacuees={session.evacueeCards} resources={session.resources} gymZones={session.customGymZones} /> : null}
            {workspaceTab === "school" ? (
              <TrainingMap mapSpaces={session.mapSpaces} placements={session.placements} households={session.households} evacuees={session.evacueeCards} revealedDeckNos={session.revealedDeckNos} resources={session.resources} areaStandard={session.settings.areaStandard} selectedHouseholdId={selectedHouseholdId} canPlaceHouseholds={hasPlacementRole} pendingResource={pendingResource} onPlace={placeTarget} onSelectHousehold={selectHousehold} onSelectResource={selectResource} onPlacePendingResource={placePendingResource} onRemovePlacement={removePlacement} onRemoveResource={removeResource} />
            ) : null}
            {workspaceTab === "gym" ? <GymPlanner placements={session.placements} households={session.households} evacuees={session.evacueeCards} revealedDeckNos={session.revealedDeckNos} mapSpaces={session.mapSpaces} resources={session.resources} zones={session.customGymZones} selectedHouseholdId={selectedHouseholdId} canPlaceHouseholds={hasPlacementRole} pendingResource={pendingResource} onPlace={placeTarget} onSelectHousehold={selectHousehold} onSelectResource={selectResource} onPlacePendingResource={placePendingResource} onAddZone={addGymZone} onDeleteZone={deleteGymZone} onMoveItem={moveGymItem} onRemovePlacement={removePlacement} onRemoveResource={removeResource} /> : null}
            {workspaceTab === "outdoor" ? <OutdoorPlanner mapSpaces={session.mapSpaces} placements={session.placements} households={session.households} evacuees={session.evacueeCards} revealedDeckNos={session.revealedDeckNos} resources={session.resources} selectedHouseholdId={selectedHouseholdId} canPlaceHouseholds={hasPlacementRole} pendingResource={pendingResource} onPlace={placeTarget} onSelectHousehold={selectHousehold} onSelectResource={selectResource} onPlacePendingResource={placePendingResource} onRemovePlacement={removePlacement} onRemoveResource={removeResource} /> : null}
            <section className={`${workspaceTab === "evacuees" ? "h-full" : "hidden"} min-h-[620px] overflow-hidden border border-slate-200 bg-white p-3 shadow-panel`}><EvacueeLedger households={session.households} evacuees={session.evacueeCards} revealedDeckNos={session.revealedDeckNos} registrations={session.registrations} mapSpaces={session.mapSpaces} focusEntryId={focusRegistrationId} onFocusHandled={clearRegistrationFocus} onAdd={addRegistration} onUpdate={updateRegistration} onDelete={deleteRegistration} /></section>
            <section className={`${workspaceTab === "complaints" ? "h-full" : "hidden"} min-h-[620px] overflow-hidden border border-slate-200 bg-white p-3 shadow-panel`}><ComplaintLedger complaints={session.complaints} events={session.events} revealedDeckNos={session.revealedDeckNos} mapSpaces={session.mapSpaces} focusEntryId={focusComplaintId} onFocusHandled={clearComplaintFocus} onUpdate={updateComplaint} onAdd={() => addComplaint()} onDelete={deleteComplaint} /></section>
          </div>
        </main>
        <aside className="flex min-h-0 flex-col rounded-md border border-slate-200 bg-white shadow-panel">
          <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2">
            {availableRightTabs.map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`rounded px-2 py-1 text-[12px] font-semibold ${tab === id ? "bg-ink text-white" : "hover:bg-slate-100"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-hidden p-3">
            {tab === "warnings" ? (
              <div className="grid h-full min-h-0 grid-rows-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
                {score && (profile?.role !== "trainee" || session.completedAt) ? (
                  <ScorePanel score={score} />
                ) : (
                  <div className="flex h-full items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-[12px] leading-6 text-slate-500">
                    평가표는 교관이 훈련을 종료하면 공개됩니다.<br />훈련 중에는 운영 검증 경고를 참고해 배치를 조정하세요.
                  </div>
                )}
                <RuleWarnings warnings={warnings} />
              </div>
            ) : null}
            {tab === "logs" ? <DecisionLogPanel logs={session.decisionLogs} /> : null}
            {tab === "memo" ? (
              <MemoPanel
                memo={session.instructorMemo}
                reflection={session.reflection}
                coach={coach}
                onMemo={(value) => void dispatchCommand(newCommand("SET_INSTRUCTOR_MEMO", { value }))}
                onReflection={(value) => void dispatchCommand(newCommand("SET_REFLECTION", { value }))}
                onCoach={callCoach}
              />
            ) : null}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

function StartForm({
  profile,
  onStart,
  onJoin,
  joinError
}: {
  profile: UserProfile;
  onStart: (settings: Omit<TrainingSettings, "startedAt">) => void;
  onJoin: (code: string) => void;
  joinError: string;
}) {
  const [teamName, setTeamName] = useState("1조");
  const [mode, setMode] = useState<TrainingSettings["mode"]>("기본");
  const [deckMode, setDeckMode] = useState<TrainingSettings["deckMode"]>("shuffled-households");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [sharedCode, setSharedCode] = useState(() => `HUG-${Math.random().toString(36).slice(2, 6).toUpperCase()}`);
  const [joinCode, setJoinCode] = useState("");
  return (
    <section className="mx-auto grid max-w-5xl gap-5 px-5 py-8 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="border border-slate-200 bg-white p-5 shadow-panel">
        <h2 className="text-[18px] font-bold">공유 세션 입장</h2>
        <p className="mt-2 text-[12px] leading-5 text-slate-500">강사가 전달한 팀 공유 코드를 입력합니다.</p>
        <Field label="공유 코드"><input className="w-full border border-slate-300 p-2 uppercase" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="HUG-0000" /></Field>
        {joinError ? <p className="mt-3 border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">{joinError}</p> : null}
        <button onClick={() => onJoin(joinCode)} className="mt-4 inline-flex w-full items-center justify-center gap-2 bg-ink px-4 py-3 text-[13px] font-bold text-white"><Wifi size={15} /> 세션 입장</button>
        <div className="mt-5 border-t border-slate-200 pt-4 text-[11px] leading-5">
          <p><strong>{profile.displayName}</strong> · {roleLabel[profile.role]}</p>
          {profile.detailedRoles.map((role) => <p key={role} className="text-slate-600">{role}</p>)}
          <p className="mt-2 text-slate-500">{usesPollingSync ? "클라우드에서 팀 변경사항 공유" : "로컬 서버에 연결된 기기 간 실시간 동기화"}</p>
        </div>
      </div>
      {profile.role !== "trainee" ? (
        <div className="border border-slate-200 bg-white p-5 shadow-panel">
          <div className="flex items-center justify-between gap-3"><h2 className="text-[20px] font-bold">새 공유 훈련 생성</h2><span className="bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">{roleLabel[profile.role]}</span></div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="팀명"><input className="w-full border border-slate-300 p-2" value={teamName} onChange={(event) => setTeamName(event.target.value)} /></Field>
            <Field label="공유 코드"><input className="w-full border border-slate-300 p-2 uppercase" value={sharedCode} onChange={(event) => setSharedCode(event.target.value.toUpperCase())} /></Field>
            <Field label="강사명"><div className="border border-slate-200 bg-slate-50 p-2">{profile.displayName}</div></Field>
            <Field label="훈련 모드"><select className="w-full border border-slate-300 p-2" value={mode} onChange={(event) => setMode(event.target.value as TrainingSettings["mode"])}><option>기본</option><option>평가</option><option>자유연습</option></select></Field>
            <Field label="수용면적 기준"><div className="border border-slate-200 bg-slate-50 p-2">초기 2.6㎡</div></Field>
            <Field label="카드 공개 방식"><select className="w-full border border-slate-300 p-2" value={deckMode} onChange={(event) => setDeckMode(event.target.value as TrainingSettings["deckMode"])}><option value="shuffled-households">세대 묶음 무작위</option><option value="integrated">통합덱 순차</option><option value="evacuees-first">세대카드 우선</option><option value="manual-events">이벤트 수동</option></select></Field>
            <Field label="제한시간"><input type="number" min={10} className="w-full border border-slate-300 p-2" value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} /></Field>
          </div>
          <button onClick={() => onStart({ teamName, sharedCode: sharedCode.trim().toUpperCase(), actorName: profile.displayName, role: profile.role, detailedRoles: profile.detailedRoles, mode, areaStandard: "initial", deckMode, durationMinutes })} className="mt-6 inline-flex items-center gap-2 bg-tealops px-4 py-3 text-[14px] font-bold text-white"><Save size={16} /> 공유 세션 생성</button>
        </div>
      ) : (
        <div className="flex items-center border-y border-slate-200 px-5 py-8 text-[13px] leading-7 text-slate-600">교육생 계정은 강사가 생성한 공유 세션에 입장합니다. 입장 후 계정에 배정된 세부 역할에 맞는 지도·대장 메뉴가 표시됩니다.</div>
      )}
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
