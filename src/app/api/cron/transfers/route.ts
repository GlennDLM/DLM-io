import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { safeEqualHex, sha256 } from "@/server/auth/crypto";
import { cleanupTransfers } from "@/server/transfers";

export const dynamic = "force-dynamic";

/** Dagelijks (Vercel Cron): verlopen transfers opruimen en afgebroken uploads verwijderen. */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEqualHex(sha256(auth), sha256(`Bearer ${env.CRON_SECRET}`))) {
    return NextResponse.json({ error: "Niet toegestaan" }, { status: 401 });
  }
  const r = await cleanupTransfers();
  return NextResponse.json({ ok: true, ...r });
}
