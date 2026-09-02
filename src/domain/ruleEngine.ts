import type {
  ComplaintLog,
  EventCard,
  EvacueePersonCard,
  Household,
  MapSpace,
  Placement,
  ResourcePlacement,
  RuleWarning,
  TrainingSession
} from "./types";
import { isOutdoorZoneResource, isVehicleOrLogisticsResource } from "./resources";

const distance = (a: MapSpace, b: MapSpace) => Math.hypot(a.x - b.x, a.y - b.y);

const fixedGymAreas = [
  { id: "gym-stage", label: "무대", x: 28, y: 0, w: 44, h: 10 },
  { id: "gym-storage-1", label: "창고 1", x: 0, y: 0, w: 14, h: 18 },
  { id: "gym-storage-2", label: "창고 2", x: 86, y: 0, w: 14, h: 18 },
  { id: "gym-terrace", label: "콘크리트 테라스", x: 22, y: 91, w: 56, h: 9 },
  { id: "gym-entry-a", label: "출입구 A", x: 3, y: 91, w: 15, h: 9 },
  { id: "gym-entry-b", label: "출입구 B", x: 82, y: 91, w: 15, h: 9 }
];

function overlaps(left: { x: number; y: number; w: number; h: number }, right: { x: number; y: number; w: number; h: number }) {
  return left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y;
}

export function getSpaceCapacity(space: MapSpace, standard: "initial" | "recovery"): number {
  if (space.areaM2) {
    return Math.max(1, Math.floor(space.areaM2 / (standard === "initial" ? 2.6 : 3.6)));
  }
  return standard === "initial"
    ? space.maxPersonsInitial ?? 0
    : space.maxPersonsRecovery ?? space.maxPersonsInitial ?? 0;
}

export function countPersonsInSpace(
  spaceId: string,
  placements: Placement[],
  households: Household[],
  evacuees: EvacueePersonCard[]
): number {
  // 개인 카드가 별도로 배치된 구성원은 세대 배치 인원에서 제외해 이중 집계를 막는다.
  const individuallyPlaced = new Set(placements.filter((placement) => placement.targetType === "person").map((placement) => placement.targetId));
  return placements
    .filter((placement) => placement.spaceId === spaceId && placement.targetType !== "resource")
    .reduce((sum, placement) => {
      if (placement.targetType === "household") {
        const household = households.find((item) => String(item.householdNo) === placement.targetId);
        if (!household) return sum;
        if (!household.memberDeckNos.length) return sum + household.memberCount;
        return sum + household.memberDeckNos.filter((deckNo) => !individuallyPlaced.has(String(deckNo))).length;
      }
      return sum + (evacuees.some((card) => String(card.deckNo) === placement.targetId) ? 1 : 0);
    }, 0);
}

export function validateSession(session: TrainingSession): RuleWarning[] {
  const warnings: RuleWarning[] = [];
  const placedEvacuees = new Set<string>();
  const revealedDeckNos = new Set(session.revealedDeckNos);
  const revealedEvacuees = session.evacueeCards.filter((person) => revealedDeckNos.has(person.deckNo));
  const revealedEvents = session.events.filter((event) => revealedDeckNos.has(event.deckNo));

  for (const space of session.mapSpaces) {
    const persons = countPersonsInSpace(space.id, session.placements, session.households, session.evacueeCards);
    const capacity = getSpaceCapacity(space, session.settings.areaStandard);
    if (space.allowSleeping && capacity > 0 && persons > capacity) {
      warnings.push({
        ruleId: "capacity",
        severity: "critical",
        message: `수용면적 초과: ${space.label} 현재 ${persons}명 / 권장 ${capacity}명`,
        recommendedAction: "인접 교실이나 체육관 등 수면 가능 공간으로 일부 세대를 재배치하세요.",
        targetId: space.id
      });
    }

    if ((!space.allowSleeping || space.isRestricted) && persons > 0) {
      warnings.push({
        ruleId: "restricted-space",
        severity: "critical",
        message: `배치 금지 구역 배치: ${space.label}에 ${persons}명이 배치되어 있습니다.`,
        recommendedAction: "화장실, 계단, 운영본부, 위험구역, 동선 구역에는 숙박 배치를 제거하세요.",
        targetId: space.id
      });
    }
  }

  const placementZones = (session.customGymZones ?? []).filter((zone) => zone.kind === "placement");
  const passageZones = (session.customGymZones ?? []).filter((zone) => zone.kind === "passage");
  for (const zone of placementZones) {
    if (!zone.capacity || !zone.areaM2 || Math.abs(zone.areaM2 - zone.capacity * 2.6) > 0.05) {
      warnings.push({
        ruleId: "gym-zone-area",
        severity: "critical",
        message: `체육관 배치구역 면적 기준 오류: ${zone.label}`,
        recommendedAction: "기존 구역을 삭제하고 수용인원을 선택해 1인당 2.6㎡ 기준으로 다시 생성하세요.",
        targetId: zone.id
      });
    }
    const occupants = session.placements
      .filter((placement) => placement.spaceId === "gym-main" && placement.zoneId === zone.id)
      .reduce((sum, placement) => placement.targetType === "household"
        ? sum + (session.households.find((household) => String(household.householdNo) === placement.targetId)?.memberCount ?? 0)
        : sum + (placement.targetType === "person" ? 1 : 0), 0);
    if (zone.capacity && occupants > zone.capacity) {
      warnings.push({
        ruleId: "gym-zone-capacity",
        severity: "critical",
        message: `체육관 수용구역 초과: ${zone.label} 현재 ${occupants}명 / 계획 ${zone.capacity}명`,
        recommendedAction: "세대를 더 큰 수용구역으로 옮기거나 1인당 2.6㎡ 기준으로 새 구역을 만드세요.",
        targetId: zone.id
      });
    }
    const blockedArea = fixedGymAreas.find((area) => overlaps(zone, area));
    if (blockedArea) {
      warnings.push({
        ruleId: "gym-zone-fixed-overlap",
        severity: "warning",
        message: `체육관 배치구역이 ${blockedArea.label}과 겹칩니다: ${zone.label}`,
        recommendedAction: "무대·창고·테라스·출입구를 비우고 수용구역을 이동하세요.",
        targetId: zone.id
      });
    }
    if (passageZones.some((passage) => overlaps(zone, passage))) {
      warnings.push({
        ruleId: "gym-zone-passage-overlap",
        severity: "warning",
        message: `체육관 배치구역이 이동 통로와 겹칩니다: ${zone.label}`,
        recommendedAction: "통로 폭을 확보하도록 수용구역 또는 통로 위치를 조정하세요.",
        targetId: zone.id
      });
    }
  }
  const unzonedGymPlacements = session.placements.filter((placement) => placement.spaceId === "gym-main" && placement.targetType !== "resource" && !placement.zoneId);
  if (unzonedGymPlacements.length) {
    warnings.push({
      ruleId: "gym-placement-without-zone",
      severity: "warning",
      message: `체육관 수용구역에 연결되지 않은 배치가 ${unzonedGymPlacements.length}건 있습니다.`,
      recommendedAction: "각 세대를 1인당 2.6㎡로 만든 수용구역에 다시 배치하세요."
    });
  }
  const allocatedGymArea = placementZones.reduce((sum, zone) => sum + (zone.areaM2 ?? 0), 0);
  if (allocatedGymArea > 420) {
    warnings.push({
      ruleId: "gym-zone-total-area",
      severity: "critical",
      message: `체육관 배치구역 총면적 초과: ${allocatedGymArea.toFixed(1)}㎡ / 체육관 420㎡`,
      recommendedAction: "통로·무대·창고 면적을 고려해 배치구역 수 또는 수용인원을 줄이세요."
    });
  }

  for (const resource of session.resources) {
    const space = session.mapSpaces.find((item) => item.id === resource.spaceId);
    if (space && isOutdoorZoneResource(resource.resourceType) && space.floor !== "OUTDOOR") {
      warnings.push({
        ruleId: "outdoor-zone-indoors",
        severity: "warning",
        message: `${resource.resourceType}이 실내 공간 ${space.label}에 배치되어 있습니다.`,
        recommendedAction: "차량 접근, 환기, 위생 동선을 고려해 운동장·주차장·시설 외부에 배치하세요.",
        targetId: resource.id
      });
    } else if (space && isVehicleOrLogisticsResource(resource.resourceType) && space.floor !== "OUTDOOR") {
      warnings.push({
        ruleId: "vehicle-resource-indoors",
        severity: "warning",
        message: `${resource.resourceType}의 차량·물류 동선을 실내 ${space.label}에서 확보하기 어렵습니다.`,
        recommendedAction: "응급차 동선을 침범하지 않는 옥외 위치를 검토하세요.",
        targetId: resource.id
      });
    }
  }

  const spacesById = new Map(session.mapSpaces.map((space) => [space.id, space]));
  const placementByPerson = new Map<string, Placement>();
  for (const placement of session.placements) {
    if (placement.targetType === "person") placementByPerson.set(placement.targetId, placement);
    if (placement.targetType === "household") {
      const household = session.households.find((item) => String(item.householdNo) === placement.targetId);
      household?.memberDeckNos.forEach((deckNo) => placementByPerson.set(String(deckNo), placement));
    }
  }

  const medicalSpaces = session.mapSpaces.filter((space) => space.kind === "medical" || space.label.includes("양호"));
  const isolationSpaces = new Set(session.resources.filter((resource) => resource.resourceType === "감염병 유증상자 격리실").map((resource) => resource.spaceId));
  const entranceSpaces = session.mapSpaces.filter((space) => ["정문", "후문"].includes(space.label));
  const toiletSpaces = session.mapSpaces.filter((space) => space.kind === "toilet");
  const petSpaces = new Set([
    ...session.mapSpaces.filter((space) => space.allowPets).map((space) => space.id),
    ...session.resources.filter((resource) => ["반려동물 구역", "소동물 보호구역(토끼장·새장)"].includes(resource.resourceType)).map((resource) => resource.spaceId)
  ]);

  for (const person of revealedEvacuees) {
    const placement = placementByPerson.get(String(person.deckNo));
    if (placement) placedEvacuees.add(String(person.deckNo));
    const space = placement ? spacesById.get(placement.spaceId) : undefined;
    if (!space || !placement) continue;

    if (person.vulnerabilityTags.includes("infection_risk") && !isolationSpaces.has(space.id)) {
      warnings.push({
        ruleId: "infection-separation",
        severity: "critical",
        message: `감염 의심자 일반공간 배치: 카드 ${person.deckNo} ${person.personLabel}`,
        recommendedAction: "보건실과 구분된 감염병 유증상자 격리실을 지정하고 그 공간으로 재배치하세요.",
        targetId: String(person.deckNo)
      });
    }

    if (person.vulnerabilityTags.some((tag) => ["elderly", "mobility", "medical"].includes(tag))) {
      const anchors = [...medicalSpaces, ...entranceSpaces, ...toiletSpaces];
      const minDistance = anchors.length ? Math.min(...anchors.map((anchor) => distance(space, anchor))) : 0;
      if (minDistance > 45) {
        warnings.push({
          ruleId: "vulnerable-distance",
          severity: "warning",
          message: `취약자 접근성 확인 필요: 카드 ${person.deckNo} ${person.personLabel}의 배치 장소가 화장실·양호실·출입구와 멉니다.`,
          recommendedAction: "1층 또는 화장실·양호실 접근성이 좋은 공간으로 조정하세요.",
          targetId: String(person.deckNo)
        });
      }
    }

    if (person.vulnerabilityTags.includes("pregnant_or_infant") && ["OUTDOOR", "GYM"].includes(space.floor)) {
      warnings.push({
        ruleId: "infant-outdoor",
        severity: "warning",
        message: `임산부·영유아 가구 야외/대형공간 배치 확인: 카드 ${person.deckNo}`,
        recommendedAction: "소음과 온도 변화가 적은 실내 공간을 우선 배정하세요.",
        targetId: String(person.deckNo)
      });
    }

    if (person.vulnerabilityTags.includes("pet") && !petSpaces.has(space.id)) {
      warnings.push({
        ruleId: "pet-zone",
        severity: "warning",
        message: `반려동물 동반 세대 별도구역 필요: 카드 ${person.deckNo}`,
        recommendedAction: "반려동물 구역을 지정하거나 야외 지정구역으로 배치하세요.",
        targetId: String(person.deckNo)
      });
    }

    if (person.vulnerabilityTags.includes("language")) {
      warnings.push({
        ruleId: "language-support",
        severity: "info",
        message: `언어지원 필요: 카드 ${person.deckNo} ${person.personLabel}`,
        recommendedAction: "통역 또는 그림 안내 자료 제공 여부를 교관 메모나 대장에 기록하세요.",
        targetId: String(person.deckNo)
      });
    }
  }

  for (const household of session.households) {
    const revealedMembers = household.memberDeckNos.filter((deckNo) => revealedDeckNos.has(deckNo));
    const memberSpaces = new Set(
      revealedMembers
        .map((deckNo) => placementByPerson.get(String(deckNo))?.spaceId)
        .filter(Boolean)
    );
    if (memberSpaces.size > 1) {
      warnings.push({
        ruleId: "household-split",
        severity: "warning",
        message: `세대 분산 배치: ${household.householdNo}세대 구성원이 ${memberSpaces.size}개 공간에 나뉘어 있습니다.`,
        recommendedAction: "감염·의료·복지피난소 이송 사유가 아니면 같은 공간으로 재배치하고, 분리 사유를 기록하세요.",
        targetId: String(household.householdNo)
      });
    }
  }

  validateEvents(revealedEvents, session.complaints, session.resources).forEach((warning) => warnings.push(warning));

  return warnings;
}

function validateEvents(events: EventCard[], complaints: ComplaintLog[], resources: ResourcePlacement[]): RuleWarning[] {
  const warnings: RuleWarning[] = [];
  const resourcesByType = new Set<string>(resources.map((resource) => resource.resourceType));

  for (const event of events) {
    const log = complaints.find((item) => item.eventDeckNo === event.deckNo);
    if (!log) {
      warnings.push({
        ruleId: "event-ledger-missing",
        severity: "warning",
        message: `이벤트 ${event.deckNo}번의 불편 접수·처리 대장 행이 없습니다.`,
        recommendedAction: "공개된 이벤트는 대장에 접수 내용을 남기세요.",
        targetId: String(event.deckNo)
      });
      continue;
    }

    if ((log.status === "완료" || log.status === "보류") && !log.result.trim()) {
      warnings.push({
        ruleId: "event-result-required",
        severity: "critical",
        message: `이벤트 ${event.deckNo}번은 처리결과 없이 ${log.status} 처리되었습니다.`,
        recommendedAction: "완료 또는 보류 처리 전 처리결과와 담당을 입력하세요.",
        targetId: String(event.deckNo)
      });
    }

    if (log.status !== "완료" && log.status !== "보류") {
      warnings.push({
        ruleId: "event-open",
        severity: "warning",
        message: `이벤트 ${event.deckNo}번이 아직 ${log.status} 상태입니다.`,
        recommendedAction: "필요 조치를 결정하고 처리결과를 작성하세요.",
        targetId: String(event.deckNo)
      });
    }

    const requiredResources = [...new Set([
      ...(event.relatedResources ?? []),
      ...(event.placementHints ?? []).map((hint) => hint.resourceType)
    ])];
    for (const required of requiredResources) {
      if (!resourcesByType.has(required)) {
        warnings.push({
          ruleId: "event-resource-missing",
          severity: "warning",
          message: `이벤트 ${event.deckNo}번 처리에 필요한 자원 누락: ${required}`,
          recommendedAction: `${required} 자원을 지도에 배치하고 관련 위치를 대장에 연결하세요.`,
          targetId: String(event.deckNo)
        });
      }
    }
  }

  return warnings;
}
