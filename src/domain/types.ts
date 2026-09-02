export type Role = "trainee" | "instructor" | "admin";

export type CardType = "evacuee" | "event";

export type ResidenceStatus = "destroyed" | "half_damaged" | "partial_damaged" | "temporary";

export type EventActionMode = "placement" | "record_only";

export type DetailedRole =
  | "세대 공간배치담당1"
  | "세대 공간배치담당2"
  | "세대 공간배치담당3"
  | "이벤트 카드 처리1"
  | "이벤트 카드 처리2"
  | "이벤트 카드 처리3";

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
  residenceStatus: ResidenceStatus;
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
  actionMode: EventActionMode;
  placementHints?: EventPlacementHint[];
  rawText: string;
}

export interface EventPlacementHint {
  resourceType: ResourceType;
  candidateSpaceIds: string[];
  candidateLabels: string[];
  guidance: string;
  preferredWorkspace?: "school" | "gym" | "outdoor";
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
  zoneId?: string;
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

export interface EvacueeRegistrationEntry {
  id: string;
  deckNo?: number;
  householdNo?: number;
  personLabel: string;
  age?: number;
  sex?: EvacueePersonCard["sex"];
  contact: string;
  address: string;
  evacuationReason: string;
  assignee: string;
  specialNotes: string;
  createdAt: string;
}

export interface CustomGymZone {
  id: string;
  kind: "passage" | "placement";
  label: string;
  capacity?: number;
  areaM2?: number;
  x: number;
  y: number;
  w: number;
  h: number;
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
    | "REMOVE_CARD"
    | "HANDLE_EVENT"
    | "ADD_RESOURCE"
    | "VALIDATE"
    | "AAR";
  summary: string;
  payload: unknown;
}

export interface TrainingSettings {
  teamName: string;
  sharedCode?: string;
  actorName: string;
  role: Role;
  detailedRoles: DetailedRole[];
  mode: "기본" | "평가" | "자유연습";
  areaStandard: "initial" | "recovery";
  deckMode: "shuffled-households" | "integrated" | "evacuees-first" | "manual-events";
  durationMinutes: number;
  startedAt: string;
}

export type ResourceType =
  | "감염병 유증상자 격리실"
  | "운영본부"
  | "직원공간"
  | "외부인 접견장소"
  | "의료지원장소(보건실)"
  | "반려동물 구역"
  | "화장실(일반인용)"
  | "화장실(장애인용)"
  | "샤워실"
  | "목욕탕"
  | "탈의실"
  | "세탁실"
  | "공용 전화기"
  | "우편소"
  | "공용 휴게실"
  | "흡연구역"
  | "텔레비전"
  | "컴퓨터"
  | "배식장소"
  | "접수대"
  | "정보게시판"
  | "불편접수처"
  | "구호차량 주차장"
  | "구호물자 보관장소"
  | "쓰레기 분리수거장"
  | "자원봉사자 주차구역"
  | "언론 주차구역"
  | "물자 하역구역"
  | "임시화장실 설치구역"
  | "급수차량 대기구역"
  | "소동물 보호구역(토끼장·새장)";

export interface ResourcePlacement {
  id: string;
  resourceType: ResourceType;
  spaceId: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  sourceEventDeckNo?: number;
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
  registrations: EvacueeRegistrationEntry[];
  customGymZones: CustomGymZone[];
  complaints: ComplaintLog[];
  decisionLogs: DecisionLog[];
  instructorMemo: string;
  reflection: string;
  completedAt?: string;
}

export interface ActiveTrainingSessionSummary {
  code: string;
  teamName: string;
  mode: TrainingSettings["mode"];
  instructorName: string;
  startedAt: string;
  updatedAt: string;
  revision: number;
  memberCount: number;
  traineeCount: number;
  revealedCards: number;
  totalCards: number;
  registeredEvacuees: number;
  handledEvents: number;
  totalEvents: number;
}

export interface ScoreBreakdown {
  casePlacement: number;
  eventHandling: number;
  total: number;
  criteria: EvaluationCriterion[];
}

export interface EvaluationCriterion {
  id: string;
  section: "casePlacement" | "eventHandling";
  label: string;
  maxScore: 5;
  score: number;
  evidence: string;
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
