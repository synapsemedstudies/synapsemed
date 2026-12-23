import { NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      { ok: true, db: "connected", latencyMs: Date.now() - start },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database unreachable";
    return NextResponse.json(
      { ok: false, db: "error", error: message },
      { status: 503 }
    );
  }
}
