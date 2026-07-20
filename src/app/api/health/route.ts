import { NextResponse } from "next/server";
import { dbGet } from "@/server/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    await dbGet("select 1 as ok");
    return NextResponse.json(
      { status: "ok", service: "web-hug" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable", service: "web-hug" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
