import { NextResponse } from "next/server";
import { isSessionCommand } from "@/domain/sessionCommands";
import { errorResponse, HttpError, requireProfile, requireSameOrigin } from "@/server/http";
import { applyTrainingCommand, joinTrainingSession, pollTrainingSession, readTrainingSession } from "@/server/trainingRepository";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const profile = await requireProfile(request);
    const { code } = await params;
    const decodedCode = decodeURIComponent(code);
    const url = new URL(request.url);
    const since = url.searchParams.get("since");
    if (since !== null) {
      const revision = Number(since);
      if (!Number.isInteger(revision) || revision < 0) throw new HttpError("올바른 동기화 버전이 필요합니다.");
      return NextResponse.json(await pollTrainingSession(profile, decodedCode, revision));
    }
    const result = url.searchParams.get("join") === "0"
      ? await readTrainingSession(profile, decodedCode)
      : await joinTrainingSession(profile, decodedCode);
    return NextResponse.json(result);
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    requireSameOrigin(request);
    const profile = await requireProfile(request);
    const { code } = await params;
    const body = await request.json().catch(() => ({})) as { command?: unknown };
    if (!isSessionCommand(body.command)) throw new HttpError("올바르지 않은 훈련 변경 요청입니다.");
    return NextResponse.json(await applyTrainingCommand(profile, decodeURIComponent(code), body.command));
  } catch (error) { return errorResponse(error); }
}
