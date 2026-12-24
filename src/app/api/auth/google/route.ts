import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/server/auth";
import { findOrCreateGoogleUser, toPublicUser } from "@/lib/server/db";

export const dynamic = "force-dynamic";

interface GoogleTokenInfo {
  sub?: string;
  aud?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  exp?: string;
}

export async function POST(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      {
        error:
          "Google Sign-In is not configured yet. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to your environment variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { credential?: string };
    const credential = (body.credential || "").trim();
    if (!credential) {
      return NextResponse.json({ error: "Missing Google credential token." }, { status: 400 });
    }

    const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const verifyRes = await fetch(verifyUrl, { cache: "no-store" });
    if (!verifyRes.ok) {
      return NextResponse.json({ error: "Invalid Google sign-in token." }, { status: 401 });
    }

    const info = (await verifyRes.json()) as GoogleTokenInfo;
    const isVerified = info.email_verified === true || info.email_verified === "true";
    const expMs = Number(info.exp || 0) * 1000;

    if (!info.sub || !info.email || !isVerified || info.aud !== clientId || expMs <= Date.now()) {
      return NextResponse.json(
        { error: "Could not verify your Google account." },
        { status: 401 }
      );
    }

    const user = await findOrCreateGoogleUser({
      googleSub: info.sub,
      email: info.email,
      name: info.name,
    });

    const response = NextResponse.json({ user: toPublicUser(user) });
    attachSessionCookie(request, response, user.id);
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to verify Google sign-in." }, { status: 500 });
  }
}
