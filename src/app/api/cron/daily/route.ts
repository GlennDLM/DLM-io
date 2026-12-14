import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { safeEqualHex, sha256 } from "@/server/auth/crypto";
import { dailyContracts } from "@/server/contracts";
import { dailySales } from "@/server/quotes";
import { dailyReports } from "@/server/reports";
import { cleanupTransfers } from "@/server/transfers";
import { dailyWebsites } from "@/server/websites";

export const dynamic = "force-dynamic";

/** Dagelijks (Vercel Cron): transfers opruimen, verlopen offertes markeren en contracten bijwerken (taken, facturatieverzoeken, signalen) en terugkerende rapportages klaarzetten. */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEqualHex(sha256(auth), sha256(`Bearer ${env.CRON_SECRET}`))) {
    return NextResponse.json({ error: "Niet toegestaan" }, { status: 401 });
  }
  const transfers = await cleanupTransfers();
  const sales = await dailySales();
  const contracts = await dailyContracts();
  const reports = await dailyReports();
  const websites = await dailyWebsites();
  return NextResponse.json({ ok: true, transfers, sales, contracts, reports, websites });
}
