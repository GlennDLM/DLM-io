import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { quoteCode } from "@/lib/sales";
import { getCurrentUser } from "@/server/auth/current-user";
import { quotePdf } from "@/server/quote-pdf";
import { buildSnapshot, quoteScopeWhere, type QuoteSnapshot } from "@/server/quotes";

export const dynamic = "force-dynamic";

/** PDF van een offerte voor medewerkers: een bewaarde versie (?versie=) of de huidige stand als concept. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  const where = await quoteScopeWhere(me, "offertes.bekijken");
  const q = where ? await db.quote.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!q) return new Response("Offerte niet gevonden", { status: 404 });

  const versionId = new URL(req.url).searchParams.get("versie");
  let snap: QuoteSnapshot;
  let draft = false;
  if (versionId) {
    const v = await db.quoteVersion.findFirst({ where: { id: versionId, quoteId: id } });
    if (!v) return new Response("Versie niet gevonden", { status: 404 });
    snap = v.snapshot as unknown as QuoteSnapshot;
  } else {
    snap = await buildSnapshot(id);
    draft = ["DRAFT", "IN_REVIEW", "APPROVED"].includes(q.status);
  }
  const pdf = await quotePdf(snap, { draft });
  await writeAudit({ action: "quote.pdf", entityType: "quote", entityId: id, actor: me, summary: `PDF van offerte ${quoteCode(q.number)} gedownload` });
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Offerte ${snap.code}${draft ? " (concept)" : ""}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
