const tagRules: Array<{ tag: string; patterns: string[] }> = [
  { tag: "elderly", patterns: ["고령", "노인", "75세", "80세", "독거"] },
  { tag: "pregnant_or_infant", patterns: ["임신", "산모", "생후", "영유아", "아기"] },
  { tag: "mobility", patterns: ["휠체어", "보행", "다리 불편", "거동"] },
  { tag: "cognitive", patterns: ["치매", "지적장애", "자폐"] },
  { tag: "infection_risk", patterns: ["기침", "고열", "인플루엔자", "감염"] },
  { tag: "medical", patterns: ["심장병", "협심증", "산소", "투석", "당뇨"] },
  { tag: "hearing", patterns: ["청각", "수화"] },
  { tag: "visual", patterns: ["맹인", "안내견", "흰 지팡이", "시각"] },
  { tag: "pet", patterns: ["반려동물", "개", "고양이", "새", "토끼", "햄스터"] },
  { tag: "language", patterns: ["외국인", "일본어", "의사소통", "통역"] },
  { tag: "vehicle", patterns: ["차량", "주차", "자동차"] }
];

export function inferVulnerabilityTags(text: string): string[] {
  const haystack = text.toLowerCase();
  return tagRules
    .filter((rule) => rule.patterns.some((pattern) => haystack.includes(pattern.toLowerCase())))
    .map((rule) => rule.tag);
}

export function tagLabel(tag: string): string {
  const labels: Record<string, string> = {
    elderly: "고령",
    pregnant_or_infant: "임산부·영유아",
    mobility: "이동약자",
    cognitive: "인지지원",
    infection_risk: "감염 의심",
    medical: "의료지원",
    hearing: "청각지원",
    visual: "시각지원",
    pet: "반려동물",
    language: "언어지원",
    vehicle: "차량"
  };
  return labels[tag] ?? tag;
}
