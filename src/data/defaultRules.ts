export const defaultRules = {
  areaStandards: {
    initialM2PerPerson: 2.6,
    recoveryM2PerPerson: 3.6
  },
  restrictedKinds: ["toilet", "stairs", "corridor", "restricted"],
  resourceTypes: [
    "감염병 유증상자 격리실",
    "운영본부",
    "직원공간",
    "외부인 접견장소",
    "의료지원장소(보건실)",
    "반려동물 구역",
    "화장실(일반인용)",
    "화장실(장애인용)",
    "샤워실",
    "목욕탕",
    "탈의실",
    "세탁실",
    "공용 전화기",
    "우편소",
    "공용 휴게실",
    "흡연구역",
    "텔레비전",
    "컴퓨터",
    "배식장소",
    "접수대",
    "정보게시판",
    "불편접수처",
    "구호차량 주차장",
    "구호물자 보관장소",
    "쓰레기 분리수거장"
  ]
} as const;
