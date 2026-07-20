import { NextResponse } from "next/server";
import type { TrainingSession } from "@/domain/types";
import { errorResponse, requireProfile, requireSameOrigin } from "@/server/http";
import { createTrainingSession, listActiveTrainingSessions } from "@/server/trainingRepository";

export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request, ["instructor", "admin"]);
    return NextResponse.json({ sessions: await listActiveTrainingSessions(profile) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const profile = await requireProfile(request, ["instructor", "admin"]);
    const body = await request.json() as { session?: TrainingSession };
    if (!body.session?.settings) throw new Error("훈련 세션 정보가 필요합니다.");
    return NextResponse.json(await createTrainingSession(profile, body.session), { status: 201 });
  } catch (error) { return errorResponse(error); }
}
