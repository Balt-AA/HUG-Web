import type {
  ComplaintLog,
  CustomGymZone,
  EvacueeRegistrationEntry,
  Household,
  Placement,
  ResourcePlacement,
  TrainingSession
} from "./types";

interface CommandBase<T extends string, P> {
  id: string;
  at: string;
  type: T;
  payload: P;
}

export type SessionCommand =
  | CommandBase<"DRAW_CARD", { deckNo: number }>
  | CommandBase<"ADD_REGISTRATION", { registration: EvacueeRegistrationEntry }>
  | CommandBase<"UPDATE_REGISTRATION", { id: string; patch: Partial<EvacueeRegistrationEntry> }>
  | CommandBase<"DELETE_REGISTRATION", { id: string }>
  | CommandBase<"UPSERT_PLACEMENT", { placement: Placement }>
  | CommandBase<"ADD_RESOURCE", { resource: ResourcePlacement }>
  | CommandBase<"MOVE_RESOURCE", { id: string; spaceId: string; x?: number; y?: number }>
  | CommandBase<"ADD_GYM_ZONE", { zone: CustomGymZone }>
  | CommandBase<"DELETE_GYM_ZONE", { id: string }>
  | CommandBase<"MOVE_GYM_ITEM", { kind: "zone" | "resource" | "placement"; id: string; x: number; y: number; zoneId?: string }>
  | CommandBase<"REMOVE_PLACEMENT", { id: string }>
  | CommandBase<"REMOVE_RESOURCE", { id: string }>
  | CommandBase<"ADD_COMPLAINT", { complaint: ComplaintLog }>
  | CommandBase<"UPDATE_COMPLAINT", { id: string; patch: Partial<ComplaintLog> }>
  | CommandBase<"DELETE_COMPLAINT", { id: string }>
  | CommandBase<"SET_INSTRUCTOR_MEMO", { value: string }>
  | CommandBase<"SET_REFLECTION", { value: string }>
  | CommandBase<"FINISH_TRAINING", { completedAt: string }>;

export interface SessionEvent {
  code: string;
  revision: number;
  actor: string;
  command: SessionCommand;
}

function withLog(
  session: TrainingSession,
  command: SessionCommand,
  actor: string,
  actionType: TrainingSession["decisionLogs"][number]["actionType"],
  summary: string,
  payload: unknown = command.payload
): TrainingSession {
  const logId = `log-${command.id}`;
  if (session.decisionLogs.some((log) => log.id === logId)) return session;
  return {
    ...session,
    decisionLogs: [
      ...session.decisionLogs,
      { id: logId, at: command.at, actor, actionType, summary, payload }
    ]
  };
}

function syncRegistrationState(session: TrainingSession, registrations: EvacueeRegistrationEntry[]) {
  const registeredDeckNos = [...new Set(registrations.flatMap((entry) => entry.deckNo ? [entry.deckNo] : []))];
  const registered = new Set(registeredDeckNos);
  const households = session.households.map((household) => {
    const registeredCount = household.memberDeckNos.filter((deckNo) => registered.has(deckNo)).length;
    const registrationStatus: Household["registrationStatus"] = registeredCount === 0
      ? "unregistered"
      : registeredCount >= household.memberCount
        ? "registered"
        : "partial";
    return { ...household, registrationStatus };
  });
  return { ...session, registrations, registeredDeckNos, households };
}

export function applySessionCommand(session: TrainingSession, command: SessionCommand, actor: string): TrainingSession {
  switch (command.type) {
    case "DRAW_CARD": {
      if (session.revealedDeckNos.includes(command.payload.deckNo)) return session;
      const card = session.deck.find((item) => item.deckNo === command.payload.deckNo);
      if (!card) return session;
      return withLog(
        { ...session, revealedDeckNos: [...session.revealedDeckNos, card.deckNo] },
        command,
        actor,
        "DRAW_CARD",
        `${card.type === "event" ? "이벤트" : "이재민"} 카드 ${card.deckNo}번을 공개했습니다.`,
        card
      );
    }
    case "ADD_REGISTRATION": {
      const registration = command.payload.registration;
      if (session.registrations.some((entry) => entry.id === registration.id || (registration.deckNo && entry.deckNo === registration.deckNo))) return session;
      const next = syncRegistrationState(session, [...session.registrations, registration]);
      return withLog(next, command, actor, "REGISTER_EVACUEE", registration.deckNo ? `카드 ${registration.deckNo}번의 수기 등록행을 추가했습니다.` : "이재민 등록 현황에 빈 행을 추가했습니다.", registration);
    }
    case "UPDATE_REGISTRATION": {
      if (!session.registrations.some((entry) => entry.id === command.payload.id)) return session;
      const registrations = session.registrations.map((entry) => entry.id === command.payload.id ? { ...entry, ...command.payload.patch } : entry);
      return withLog(syncRegistrationState(session, registrations), command, actor, "REGISTER_EVACUEE", "이재민 등록 현황을 수정했습니다.");
    }
    case "DELETE_REGISTRATION": {
      const registration = session.registrations.find((entry) => entry.id === command.payload.id);
      if (!registration) return session;
      const next = syncRegistrationState(session, session.registrations.filter((entry) => entry.id !== command.payload.id));
      return withLog(next, command, actor, "REGISTER_EVACUEE", "이재민 등록행을 삭제했습니다.", registration);
    }
    case "UPSERT_PLACEMENT": {
      const placement = command.payload.placement;
      const previous = session.placements.find((item) => item.targetType === placement.targetType && item.targetId === placement.targetId);
      const placements = [...session.placements.filter((item) => !(item.targetType === placement.targetType && item.targetId === placement.targetId)), placement];
      const households = placement.targetType === "household"
        ? session.households.map((household) => household.householdNo === Number(placement.targetId) ? { ...household, placedSpaceId: placement.spaceId } : household)
        : session.households;
      return withLog(
        { ...session, placements, households },
        command,
        actor,
        previous ? "MOVE_CARD" : "PLACE_CARD",
        `${placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`}를 지도 공간에 ${previous ? "재배치" : "배치"}했습니다.`,
        placement
      );
    }
    case "ADD_RESOURCE": {
      const resource = command.payload.resource;
      if (session.resources.some((item) => item.id === resource.id)) return session;
      const complaints = resource.sourceEventDeckNo
        ? session.complaints.map((complaint) => complaint.eventDeckNo === resource.sourceEventDeckNo
          ? {
              ...complaint,
              relatedSpaceId: resource.spaceId,
              relatedResourceIds: [...new Set([...(complaint.relatedResourceIds ?? []), resource.id])]
            }
          : complaint)
        : session.complaints;
      return withLog({ ...session, resources: [...session.resources, resource], complaints }, command, actor, "ADD_RESOURCE", `${resource.resourceType} 자원을 배치했습니다.`, resource);
    }
    case "MOVE_RESOURCE": {
      const resource = session.resources.find((item) => item.id === command.payload.id);
      if (!resource) return session;
      const resources = session.resources.map((item) => item.id === resource.id ? { ...item, spaceId: command.payload.spaceId, x: command.payload.x, y: command.payload.y } : item);
      return withLog({ ...session, resources }, command, actor, "MOVE_CARD", `${resource.resourceType} 자원을 재배치했습니다.`);
    }
    case "ADD_GYM_ZONE": {
      const zone = command.payload.zone;
      if (session.customGymZones.some((item) => item.id === zone.id)) return session;
      return withLog({ ...session, customGymZones: [...session.customGymZones, zone] }, command, actor, "PLACE_CARD", `${zone.label}을 체육관 도면에 지정했습니다.`, zone);
    }
    case "DELETE_GYM_ZONE": {
      const zone = session.customGymZones.find((item) => item.id === command.payload.id);
      if (!zone) return session;
      const removedPlacements = session.placements.filter((placement) => placement.zoneId === zone.id);
      const removedHouseholds = new Set(removedPlacements.filter((placement) => placement.targetType === "household").map((placement) => placement.targetId));
      const households = session.households.map((household) => removedHouseholds.has(String(household.householdNo)) ? { ...household, placedSpaceId: undefined } : household);
      return withLog({
        ...session,
        customGymZones: session.customGymZones.filter((item) => item.id !== zone.id),
        placements: session.placements.filter((placement) => placement.zoneId !== zone.id),
        households
      }, command, actor, "REMOVE_CARD", `${zone.label}과 연결된 배치를 삭제했습니다.`, { zone, removedPlacements });
    }
    case "MOVE_GYM_ITEM": {
      const { kind, id, x, y } = command.payload;
      if (kind === "zone") {
        const zone = session.customGymZones.find((item) => item.id === id);
        if (!zone) return session;
        const dx = x - zone.x;
        const dy = y - zone.y;
        const placements = session.placements.map((item) => item.zoneId === id
          ? { ...item, x: item.x == null ? item.x : Math.max(0, Math.min(100, item.x + dx)), y: item.y == null ? item.y : Math.max(0, Math.min(100, item.y + dy)) }
          : item);
        return withLog({
          ...session,
          customGymZones: session.customGymZones.map((item) => item.id === id ? { ...item, x, y } : item),
          placements
        }, command, actor, "MOVE_CARD", `${zone.label}과 연결된 세대 위치를 이동했습니다.`);
      }
      if (kind === "resource") {
        const resource = session.resources.find((item) => item.id === id);
        if (!resource) return session;
        return withLog({ ...session, resources: session.resources.map((item) => item.id === id ? { ...item, x, y } : item) }, command, actor, "MOVE_CARD", `${resource.resourceType} 위치를 세부 조정했습니다.`);
      }
      const placement = session.placements.find((item) => item.id === id);
      if (!placement) return session;
      return withLog({ ...session, placements: session.placements.map((item) => item.id === id ? { ...item, x, y, zoneId: command.payload.zoneId ?? item.zoneId } : item) }, command, actor, "MOVE_CARD", `${placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`} 위치를 세부 조정했습니다.`);
    }
    case "REMOVE_PLACEMENT": {
      const placement = session.placements.find((item) => item.id === command.payload.id);
      if (!placement) return session;
      const placements = session.placements.filter((item) => item.id !== placement.id);
      const households = placement.targetType === "household"
        ? session.households.map((household) => household.householdNo === Number(placement.targetId) ? { ...household, placedSpaceId: undefined } : household)
        : session.households;
      return withLog({ ...session, placements, households }, command, actor, "REMOVE_CARD", `${placement.targetType === "household" ? `${placement.targetId}세대` : `카드 ${placement.targetId}`} 배치를 취소했습니다.`, placement);
    }
    case "REMOVE_RESOURCE": {
      const resource = session.resources.find((item) => item.id === command.payload.id);
      if (!resource) return session;
      return withLog({ ...session, resources: session.resources.filter((item) => item.id !== resource.id) }, command, actor, "REMOVE_CARD", `${resource.resourceType} 자원 배치를 취소했습니다.`, resource);
    }
    case "ADD_COMPLAINT": {
      const complaint = command.payload.complaint;
      if (session.complaints.some((item) => item.id === complaint.id)) return session;
      return withLog({ ...session, complaints: [...session.complaints, complaint] }, command, actor, "HANDLE_EVENT", complaint.eventDeckNo ? `이벤트 ${complaint.eventDeckNo}번의 접수 행을 추가했습니다.` : "불편 접수 행을 추가했습니다.", complaint);
    }
    case "UPDATE_COMPLAINT": {
      if (!session.complaints.some((item) => item.id === command.payload.id)) return session;
      const complaints = session.complaints.map((item) => item.id === command.payload.id ? { ...item, ...command.payload.patch } : item);
      return withLog({ ...session, complaints }, command, actor, "HANDLE_EVENT", "불편 접수·처리 대장을 수정했습니다.");
    }
    case "DELETE_COMPLAINT": {
      const complaint = session.complaints.find((item) => item.id === command.payload.id);
      if (!complaint) return session;
      return withLog({ ...session, complaints: session.complaints.filter((item) => item.id !== complaint.id) }, command, actor, "HANDLE_EVENT", "불편 접수 행을 삭제했습니다.", complaint);
    }
    case "SET_INSTRUCTOR_MEMO":
      return { ...session, instructorMemo: command.payload.value };
    case "SET_REFLECTION":
      return { ...session, reflection: command.payload.value };
    case "FINISH_TRAINING":
      if (session.completedAt) return session;
      return withLog({ ...session, completedAt: command.payload.completedAt }, command, actor, "AAR", "훈련을 종료하고 AAR을 생성했습니다.");
  }
}

const commandTypes = new Set<SessionCommand["type"]>([
  "DRAW_CARD", "ADD_REGISTRATION", "UPDATE_REGISTRATION", "DELETE_REGISTRATION", "UPSERT_PLACEMENT",
  "ADD_RESOURCE", "MOVE_RESOURCE", "ADD_GYM_ZONE", "DELETE_GYM_ZONE", "MOVE_GYM_ITEM", "REMOVE_PLACEMENT",
  "REMOVE_RESOURCE", "ADD_COMPLAINT", "UPDATE_COMPLAINT", "DELETE_COMPLAINT", "SET_INSTRUCTOR_MEMO",
  "SET_REFLECTION", "FINISH_TRAINING"
]);

export function isSessionCommand(value: unknown): value is SessionCommand {
  if (!value || typeof value !== "object") return false;
  const command = value as Record<string, unknown>;
  return typeof command.id === "string"
    && command.id.length <= 120
    && typeof command.at === "string"
    && typeof command.type === "string"
    && commandTypes.has(command.type as SessionCommand["type"])
    && Boolean(command.payload && typeof command.payload === "object");
}
