import { NextResponse } from "next/server";
import { errorResponse, requireProfile } from "@/server/http";
import { joinTrainingSession } from "@/server/trainingRepository";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const profile = requireProfile(request);
    const { code } = await params;
    return NextResponse.json(joinTrainingSession(profile, decodeURIComponent(code)));
  } catch (error) { return errorResponse(error); }
}
