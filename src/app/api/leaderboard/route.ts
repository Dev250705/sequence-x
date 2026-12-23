import { NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ entries: getLeaderboard() });
}
