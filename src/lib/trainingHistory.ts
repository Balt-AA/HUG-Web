import type { TrainingRecord } from "@/domain/trainingRecord";

export type { TrainingRecord, TrainingRecordStats } from "@/domain/trainingRecord";

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "훈련 기록을 처리하지 못했습니다.");
  return body;
}

export async function loadTrainingRecords(): Promise<{ records: TrainingRecord[]; source: "server" }> {
  const response = await fetch("/api/training-records", { cache: "no-store" });
  return { records: await readResponse<TrainingRecord[]>(response), source: "server" };
}

export async function deleteTrainingRecord(id: string) {
  const response = await fetch(`/api/training-records/${encodeURIComponent(id)}`, { method: "DELETE" });
  await readResponse<{ ok: true }>(response);
}
