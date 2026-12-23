import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(request, response);
  return response;
}
