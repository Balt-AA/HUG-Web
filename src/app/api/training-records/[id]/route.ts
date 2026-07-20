import { NextResponse } from "next/server";
import { errorResponse, requireProfile, requireSameOrigin } from "@/server/http";
import { deleteTrainingRecord } from "@/server/trainingRepository";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireSameOrigin(request);
    const { id } = await params;
    await deleteTrainingRecord(await requireProfile(request), decodeURIComponent(id));
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
