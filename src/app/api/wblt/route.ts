import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { errorResponse, requireProfile, requireSameOrigin } from "@/server/http";
import { newId } from "@/server/auth";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const profile = requireProfile(request);
    const result = await request.json() as Record<string, unknown>;
    const teamName = String(result.teamName || "").slice(0, 200);
    getDb().prepare("insert into wblt_results (id, user_id, team_name, result_json, created_at) values (?, ?, ?, ?, ?)")
      .run(newId("wblt"), profile.id, teamName, JSON.stringify(result), new Date().toISOString());
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
