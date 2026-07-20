import { NextResponse } from "next/server";
import { errorResponse, requireProfile } from "@/server/http";
import { listTrainingRecords } from "@/server/trainingRepository";

export async function GET(request: Request) {
  try { return NextResponse.json(await listTrainingRecords(await requireProfile(request))); }
  catch (error) { return errorResponse(error); }
}
