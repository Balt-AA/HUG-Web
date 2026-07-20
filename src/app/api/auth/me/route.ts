import { NextResponse } from "next/server";
import { getRequestProfile } from "@/server/auth";

export async function GET(request: Request) {
  const profile = await getRequestProfile(request);
  return profile ? NextResponse.json({ profile }) : NextResponse.json({ profile: null }, { status: 401 });
}
