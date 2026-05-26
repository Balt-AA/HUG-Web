export type Role = "trainee" | "instructor" | "admin";

export type CardType = "evacuee" | "event";

export type Floor = "1F" | "2F" | "3F" | "OUTDOOR" | "GYM";

export type EventCategory =
  | "접수"
  | "물자"
  | "시설"
  | "위생"
  | "화장실"
  | "보건"
  | "감염"
  | "언론"
  | "방문"
  | "교통"
  | "안부확인"
  | "자원봉사"
  | "생활민원"
  | "정보제공"
  | "급식"
  | "취약자"
  | "통신"
  | "기타";

export interface EvacueePersonCard {
  type: "evacuee";
  deckNo: number;
  householdNo: number;
  personLabel: string;
  age?: number;
  sex?: "남" | "여" | "기타" | "미상";
  relationshipText: string;
  isHouseholdHead?: boolean;
  householdText: string;
  specialNotes: string;
  vulnerabilityTags: string[];
  rawText: string;
}

export interface EventCard {
  type: "event";
  sequence: number;
  deckNo: number;
  content: string;
  category: EventCategory;
  expectedActions: string[];
  suggestedLedgerText?: string;
  relatedResources?: string[];
  rawText: string;
}

export type DeckCard = EvacueePersonCard | EventCard;

export interface Household {
  householdNo: number;
  memberDeckNos: number[];
  householdHeadText: string;
  memberCount: number;
  specialNotes: string;
  placedSpaceId?: string;
  registrationStatus: "unregistered" | "partial" | "registered";
}

export interface MapSpace {
  id: string;
  label: string;
  floor: Floor;
  kind:
    | "classroom"
    | "gym"
    | "office"
    | "medical"
    | "toilet"
    | "stairs"
    | "corridor"
    | "parking"
    | "yard"
    | "storage"
    | "restricted"
    | "resource";
  areaM2?: number;
  maxPersonsInitial?: number;
  maxPersonsRecovery?: number;
  allowSleeping: boolean;
  allowPets?: boolean;
  allowParking?: boolean;
  allowResourceStorage?: boolean;
  isRestricted?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Placement {
  id: string;
  targetType: "person" | "household" | "resource";
  targetId: string;
  spaceId: string;
  x?: number;
  y?: number;
  createdAt: string;
  note?: string;
}

export interface ComplaintLog {
  id: string;
  eventDeckNo?: number;
  receivedAt: string;
  content: string;
  assignee?: string;
  result: string;
  status: "접수" | "처리중" | "완료" | "보류";
  relatedSpaceId?: string;
  relatedResourceIds?: string[];
  note?: string;
}

export interface DecisionLog {
  id: string;
  at: string;
  actor: string;
  actionType:
    | "DRAW_CARD"
    | "REGISTER_EVACUEE"
    | "PLACE_CARD"
    | "MOVE_CARD"
    | "HANDLE_EVENT"
    | "ADD_RESOURCE"
    | "VALIDATE"
    | "AAR";
  summary: string;
  payload: unknown;
}

export interface TrainingSettings {
  teamName: string;
  actorName: string;
  role: Role;
  mode: "기본" | "평가" | "자유연습";
  areaStandard: "initial" | "recovery";
  deckMode: "integrated" | "evacuees-first" | "manual-events";
  durationMinutes: number;
  startedAt: string;
}

export interface ResourcePlacement {
  id: string;
  resourceType:
    | "임시화장실"
    | "샤워부스"
    | "목욕탕"
    | "배식장소"
    | "물자보관소"
    | "게시판"
    | "접수처"
    | "휴게실"
    | "흡연구역"
    | "반려동물 구역"
    | "쓰레기장"
    | "임시전화"
    | "임시우편소"
    | "메일박스";
  spaceId: string;
  createdAt: string;
}

export interface RuleWarning {
  ruleId: string;
  severity: "critical" | "warning" | "info";
  message: string;
  recommendedAction: string;
  targetId?: string;
}

export interface TrainingSession {
  settings: TrainingSettings;
  deck: DeckCard[];
  revealedDeckNos: number[];
  registeredDeckNos: number[];
  households: Household[];
  evacueeCards: EvacueePersonCard[];
  events: EventCard[];
  mapSpaces: MapSpace[];
  placements: Placement[];
  resources: ResourcePlacement[];
  complaints: ComplaintLog[];
  decisionLogs: DecisionLog[];
  instructorMemo: string;
  reflection: string;
  completedAt?: string;
}

export interface ScoreBreakdown {
  registration: number;
  placement: number;
  vulnerability: number;
  events: number;
  ledger: number;
  reflection: number;
  total: number;
}

export interface AarReportData {
  overview: {
    teamName: string;
    startedAt: string;
    completedAt?: string;
    revealedEvacuees: number;
    revealedEvents: number;
    registeredEvacuees: number;
    placedHouseholds: number;
  };
  warnings: RuleWarning[];
  score: ScoreBreakdown;
  completedEvents: ComplaintLog[];
  pendingEvents: ComplaintLog[];
  spaceSummary: Array<{
    spaceId: string;
    label: string;
    persons: number;
    households: number;
    capacity: number;
  }>;
  goodPoints: string[];
  improvements: string[];
  nextRecommendations: string[];
  timeline: DecisionLog[];
}
