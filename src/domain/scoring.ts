import type { EvaluationCriterion, EvacueePersonCard, TrainingSession } from "./types";

function criterion(
  id: string,
  section: EvaluationCriterion["section"],
  label: string,
  ratio: number,
  evidence: string
): EvaluationCriterion {
  return { id, section, label, maxScore: 5, score: Math.max(0, Math.min(5, Math.round(ratio * 5))), evidence };
}

function personSpaceMap(session: TrainingSession): Map<number, string> {
  const result = new Map<number, string>();
  // 세대 배치를 먼저 반영하고, 개인 카드 배치가 있으면 그것이 우선한다.
  for (const placement of session.placements) {
    if (placement.targetType === "household") {
      session.households.find((item) => String(item.householdNo) === placement.targetId)?.memberDeckNos.forEach((deckNo) => result.set(deckNo, placement.spaceId));
    }
  }
  for (const placement of session.placements) {
    if (placement.targetType === "person") result.set(Number(placement.targetId), placement.spaceId);
  }
  return result;
}

function ratioOf(cards: EvacueePersonCard[], predicate: (card: EvacueePersonCard) => boolean): number {
  return cards.length ? cards.filter(predicate).length / cards.length : 0;
}

function keywordResult(session: TrainingSession, deckNo: number, keywords: string[]): number {
  if (!session.revealedDeckNos.includes(deckNo)) return 0;
  const text = session.complaints.filter((log) => log.eventDeckNo === deckNo).map((log) => `${log.content} ${log.result}`).join(" ");
  if (!text.trim()) return 0;
  return keywords.filter((keyword) => text.includes(keyword)).length / keywords.length;
}

export function scoreSession(session: TrainingSession) {
  const revealedEvacuees = session.evacueeCards.filter((card) => session.revealedDeckNos.includes(card.deckNo));
  const revealedEvents = session.events.filter((event) => session.revealedDeckNos.includes(event.deckNo));
  const spaces = personSpaceMap(session);
  const placed = (card: EvacueePersonCard) => spaces.has(card.deckNo);
  const spaceFor = (card: EvacueePersonCard) => session.mapSpaces.find((space) => space.id === spaces.get(card.deckNo));
  const registrations = session.registrations ?? [];
  const customGymZones = session.customGymZones ?? [];
  const writtenRegistrations = registrations.filter((entry) => entry.deckNo && entry.personLabel.trim() && entry.evacuationReason.trim() && entry.assignee.trim());
  const revealedWrittenCount = writtenRegistrations.filter((entry) => session.revealedDeckNos.includes(entry.deckNo!)).length;
  const registrationRatio = revealedEvacuees.length ? revealedWrittenCount / revealedEvacuees.length : 0;

  const destroyed = revealedEvacuees.filter((card) => card.residenceStatus === "destroyed");
  const shortStay = revealedEvacuees.filter((card) => ["half_damaged", "partial_damaged"].includes(card.residenceStatus));
  const temporary = revealedEvacuees.filter((card) => card.residenceStatus === "temporary");
  const residents = revealedEvacuees.filter((card) => card.residenceStatus !== "temporary");
  const care = revealedEvacuees.filter((card) => card.vulnerabilityTags.some((tag) => ["medical", "infection_risk", "cognitive"].includes(tag)));
  const vulnerable = revealedEvacuees.filter((card) => card.vulnerabilityTags.some((tag) => ["elderly", "mobility", "pregnant_or_infant", "visual", "hearing"].includes(tag)));
  const petCards = revealedEvacuees.filter((card) => card.vulnerabilityTags.includes("pet"));
  const singleCards = revealedEvacuees.filter((card) => session.households.find((household) => household.householdNo === card.householdNo)?.memberCount === 1);
  const orphanCards = revealedEvacuees.filter((card) => card.householdNo === 17 || /부모를 잃|보호자/.test(card.specialNotes));

  const temporarySpaces = new Set(temporary.map((card) => spaces.get(card.deckNo)).filter(Boolean));
  const residentSpaces = new Set(residents.map((card) => spaces.get(card.deckNo)).filter(Boolean));
  const separatedTemporary = temporary.length > 0 && temporary.every(placed) && ![...temporarySpaces].some((id) => residentSpaces.has(id));
  const passageReady = customGymZones.some((zone) => zone.kind === "passage");
  const completeLogs = revealedEvents.filter((event) => session.complaints.some((log) => log.eventDeckNo === event.deckNo && Boolean(log.content.trim()) && Boolean(log.assignee?.trim()) && Boolean(log.result.trim()) && ["완료", "보류"].includes(log.status)));
  const hasResource = (...names: string[]) => session.resources.some((resource) => names.includes(resource.resourceType));
  const revealed = (deckNo: number) => session.revealedDeckNos.includes(deckNo);
  const relevantRatio = (deckNos: number[], satisfied: boolean) => {
    const count = deckNos.filter(revealed).length;
    return count ? (satisfied ? 1 : 0) : 0;
  };

  const caseCriteria: EvaluationCriterion[] = [
    criterion("case-1", "casePlacement", "이재민 등록 현황을 충실히 작성했는가? 25가구 104명(일시대피자 30명, 이재민 74명)", registrationRatio, `${revealedWrittenCount}/${revealedEvacuees.length}명 수기작성 완료`),
    criterion("case-2", "casePlacement", "사례배치 시 이동 통로를 고려하여 배치하였는가?", revealedEvacuees.length ? (ratioOf(revealedEvacuees, placed) + (passageReady ? 1 : 0)) / 2 : 0, passageReady ? "체육관 이동 통로 지정됨" : "체육관 이동 통로 미지정"),
    criterion("case-3", "casePlacement", "완전 파손 사례는 체류기간을 고려하여 출입구와 먼쪽에 배치했는가?", ratioOf(destroyed, (card) => placed(card) && (spaceFor(card)?.floor !== "1F" || (spaceFor(card)?.x ?? 0) >= 40)), `${destroyed.filter(placed).length}/${destroyed.length}명 배치`),
    criterion("case-4", "casePlacement", "일부·부분 파손 사례는 출입구와 가까운 쪽에 배치했는가?", ratioOf(shortStay, (card) => placed(card) && ["1F", "GYM"].includes(spaceFor(card)?.floor ?? "")), `${shortStay.filter(placed).length}/${shortStay.length}명 배치`),
    criterion("case-5", "casePlacement", "일시 대피자(여행객, 파손없음)는 이재민과 구분하여 배치했는가?", separatedTemporary ? 1 : 0, separatedTemporary ? "일시대피자 공간 분리" : "분리 배치 미완료"),
    criterion("case-6", "casePlacement", "돌봄을 위한 질환자를 구분하여 배치했는가?", ratioOf(care, placed), `${care.filter(placed).length}/${care.length}명 배치`),
    criterion("case-7", "casePlacement", "보호자가 없는 아동을 구분하여 배치했는가?", ratioOf(orphanCards, placed), `${orphanCards.filter(placed).length}/${orphanCards.length}명 배치`),
    criterion("case-8", "casePlacement", "1인 가구 세대는 이들의 특성을 고려하여 배치하였는가?", ratioOf(singleCards, placed), `${singleCards.filter(placed).length}/${singleCards.length}명 배치`),
    criterion("case-9", "casePlacement", "장애인, 노인, 임산부, 영유아 등 구호약자 세대를 편의시설·출입구 가까이에 배치했는가?", ratioOf(vulnerable, (card) => placed(card) && ["1F", "GYM"].includes(spaceFor(card)?.floor ?? "")), `${vulnerable.filter(placed).length}/${vulnerable.length}명 배치`),
    criterion("case-10", "casePlacement", "반려동물을 감염관리상 이재민과 분리된 공간에 배치했는가?", petCards.length ? (hasResource("반려동물 구역") && petCards.every(placed) ? 1 : 0) : 0, hasResource("반려동물 구역") ? "반려동물 구역 설치" : "반려동물 구역 미설치")
  ];

  const eventCriteria: EvaluationCriterion[] = [
    criterion("event-1", "eventHandling", "불편 접수·처리 대장을 충실히 작성했는가? 45개", revealedEvents.length ? completeLogs.length / revealedEvents.length : 0, `${completeLogs.length}/${revealedEvents.length}건 작성 완료`),
    criterion("event-2", "eventHandling", "감염병 유증상자를 보건실이 아닌 별도 격리 공간에 배치했는가?", relevantRatio([38], hasResource("감염병 유증상자 격리실")), hasResource("감염병 유증상자 격리실") ? "별도 격리실 설치" : "별도 격리실 미설치"),
    criterion("event-3", "eventHandling", "화장실·샤워실·탈의실·목욕탕·세탁실을 주거시설 가까이에 배치했는가?", relevantRatio([58, 76, 78, 85, 147, 171, 178], ["화장실(일반인용)", "샤워실", "탈의실", "목욕탕", "세탁실"].filter((name) => hasResource(name)).length / 5 >= 0.6), "편의시설 배치 상태를 지도에서 확인"),
    criterion("event-4", "eventHandling", "취재진·국무총리 등 외부인 접견 장소를 마련했는가?", relevantRatio([31, 159, 249], hasResource("외부인 접견장소")), hasResource("외부인 접견장소") ? "접견장소 설치" : "접견장소 미설치"),
    criterion("event-5", "eventHandling", "구호물자 보관 장소를 마련했는가?", relevantRatio([17, 51, 184, 185, 198, 207, 248], hasResource("구호물자 보관장소")), hasResource("구호물자 보관장소") ? "보관장소 설치" : "보관장소 미설치"),
    criterion("event-6", "eventHandling", "[이벤트 30] 운영본부를 마련했는가?", relevantRatio([30], hasResource("운영본부")), hasResource("운영본부") ? "운영본부 설치" : "운영본부 미설치"),
    criterion("event-7", "eventHandling", "[이벤트 31] 외부인 통제, 사생활 보호와 정보제공의 균형을 유지했는가?", keywordResult(session, 31, ["통제", "사생활", "정보"]), "처리결과에서 통제·사생활·정보제공 근거 확인"),
    criterion("event-8", "eventHandling", "[이벤트 85] 이동식 화장실 20개의 필요성과 소요·배치공간을 판단했는가?", keywordResult(session, 85, ["필요", "소요", "배치"]), "처리결과에서 필요성·소요·배치 근거 확인"),
    criterion("event-9", "eventHandling", "[이벤트 146] 수인성 감염병 예방을 위한 폐수 처리 방법을 판단했는가?", keywordResult(session, 146, ["폐수", "감염", "처리"]), "처리결과에서 폐수·감염예방 근거 확인"),
    criterion("event-10", "eventHandling", "[이벤트 191] 복지 피난소 이송 우선순위를 적절히 판단했는가?", keywordResult(session, 191, ["우선", "고령", "장애", "이송"]), "처리결과에서 우선순위·요배려자 근거 확인")
  ];

  const criteria = [...caseCriteria, ...eventCriteria];
  const casePlacement = caseCriteria.reduce((sum, item) => sum + item.score, 0);
  const eventHandling = eventCriteria.reduce((sum, item) => sum + item.score, 0);
  return { casePlacement, eventHandling, total: casePlacement + eventHandling, criteria };
}
