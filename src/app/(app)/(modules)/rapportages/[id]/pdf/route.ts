import { writeAudit } from "@/lib/audit";
import { ForbiddenError, getCurrentUser } from "@/server/auth/current-user";
import { reportPdf } from "@/server/report-pdf";
import { reportPdfContent } from "@/server/reports";

export const dynamic = "force-dynamic";

/** PDF voor medewerkers: goedgekeurd → vaste versie; anders concept van de huidige inhoud met watermerk. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  let data;
  try { data = await reportPdfContent(me, id); } catch (e) {
    return new Response(e instanceof ForbiddenError ? "Geen toegang" : "Rapportage niet gevonden", { status: e instanceof ForbiddenError ? 403 : 404 });
  }
  const pdf = await reportPdf(data.content, data.reportId, { draft: data.draft });
  await writeAudit({ action: "report.pdf", entityType: "report", entityId: data.reportId, actor: me, summary: `PDF van rapportage ${data.content.code} bekeken` });
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Rapportage ${data.content.code}${data.draft ? " (concept)" : ""}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
