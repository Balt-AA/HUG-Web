export const defaultRules = {
  areaStandards: {
    initialM2PerPerson: 2.6,
    recoveryM2PerPerson: 3.6
  },
  restrictedKinds: ["toilet", "stairs", "corridor", "restricted"],
  resourceTypes: [
    "임시화장실",
    "샤워부스",
    "목욕탕",
    "배식장소",
    "물자보관소",
    "게시판",
    "접수처",
    "휴게실",
    "흡연구역",
    "반려동물 구역",
    "쓰레기장",
    "임시전화",
    "임시우편소",
    "메일박스"
  ]
} as const;
