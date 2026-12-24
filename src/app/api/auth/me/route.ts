import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/server/auth";
import { findUserById, toPublicUser } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const userId = getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ user: null });
  }
  const user = await findUserById(userId);
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({ user: toPublicUser(user) });
}
