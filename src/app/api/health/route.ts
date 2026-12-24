import { NextResponse } from "next/server";
import { getMongoDb, isMongoConfigured } from "@/lib/server/mongo";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json({ ok: true, service: "sequence-x", database: "local-file" });
  }
  try {
    const db = await getMongoDb();
    if (!db) {
      return NextResponse.json({ ok: false, service: "sequence-x", database: "disconnected" }, { status: 503 });
    }
    await db.command({ ping: 1 });
    return NextResponse.json({ ok: true, service: "sequence-x", database: "mongodb" });
  } catch {
    return NextResponse.json({ ok: false, service: "sequence-x", database: "error" }, { status: 503 });
  }
}
