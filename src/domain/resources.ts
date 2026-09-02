import type { ResourceType } from "./types";

const outdoorZoneSizes: Partial<Record<ResourceType, { w: number; h: number }>> = {
  "자원봉사자 주차구역": { w: 18, h: 10 },
  "언론 주차구역": { w: 18, h: 10 },
  "물자 하역구역": { w: 22, h: 11 },
  "임시화장실 설치구역": { w: 17, h: 10 },
  "급수차량 대기구역": { w: 18, h: 10 },
  "소동물 보호구역(토끼장·새장)": { w: 15, h: 11 }
};

export function getResourceFootprint(resourceType: ResourceType) {
  return outdoorZoneSizes[resourceType];
}

export function isOutdoorZoneResource(resourceType: ResourceType) {
  return Boolean(outdoorZoneSizes[resourceType]);
}

export function isVehicleOrLogisticsResource(resourceType: ResourceType) {
  return [
    "구호차량 주차장",
    "자원봉사자 주차구역",
    "언론 주차구역",
    "물자 하역구역",
    "급수차량 대기구역"
  ].includes(resourceType);
}
