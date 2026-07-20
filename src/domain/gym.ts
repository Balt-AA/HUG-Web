import type { CustomGymZone } from "./types";

export const GYM_AREA_M2 = 420;
export const INITIAL_AREA_PER_PERSON_M2 = 2.6;

export function createCapacityZone(capacity: number, center: { x: number; y: number }): Omit<CustomGymZone, "id"> {
  const normalizedCapacity = Math.max(1, Math.min(20, Math.round(capacity)));
  const areaM2 = normalizedCapacity * INITIAL_AREA_PER_PERSON_M2;
  const widthM = Math.sqrt(areaM2 * 1.5);
  const heightM = areaM2 / widthM;
  const w = Math.min(35, (widthM / 24) * 100);
  const h = Math.min(35, (heightM / 17.5) * 100);
  return {
    kind: "placement",
    label: `${normalizedCapacity}명 배치구역 · ${areaM2.toFixed(1)}㎡`,
    capacity: normalizedCapacity,
    areaM2,
    x: Math.max(0, Math.min(100 - w, center.x - w / 2)),
    y: Math.max(10, Math.min(91 - h, center.y - h / 2)),
    w,
    h
  };
}
