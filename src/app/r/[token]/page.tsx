import { cookies } from "next/headers";
import { Download } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { ReportView } from "@/components/report/report-view";
import { formatDateLong } from "@/lib/format";
import { SESSION_COOKIE } from "@/server/auth/session";
import { publicReport, reportImageUrl } from "@/server/reports";

export const metadata = { title: "Rapportage" };

function Message({ title, text }: { title: string; text: string }) {
  return (<div className="space-y-2 py-6 text-center"><h1 className="text-xl font-semibold">{title}</h1><p className="text-[14px] text-muted">{text}</p></div>);
}

export default async function PublicReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Alleen meetellen als 'bekeken' wanneer er geen medewerker is ingelogd.
  const staff = !!(await cookies()).get(SESSION_COOKIE);
  const pub = await publicReport(token, { count: staff ? undefined : "view" });
  if (!pub) return <Message title="Rapportage niet gevonden" text="Controleer of je de volledige link hebt geopend. Neem anders contact op met De Leo Media." />;
  if (pub.state === "revoked") return <Message title="Deze link is ingetrokken" text="De rapportage is niet meer via deze link te bekijken. Neem contact op met De Leo Media voor een nieuwe link." />;
  if (pub.state === "expired") return <Message title="Deze link is verlopen" text="De geldigheid van deze link is voorbij. Neem contact op met De Leo Media voor een nieuwe link." />;
  const c = pub.content;
  const images: Record<string, string> = {};
  for (const b of c.blocks) {
    if (b.type === "image" && b.data.fileId && !images[b.data.fileId]) {
      const url = await reportImageUrl(pub.reportId, b.data.fileId);
      if (url) images[b.data.fileId] = url;
    }
  }
  return (
    <article className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <span>{c.approvedAt ? `Goedgekeurd op ${formatDateLong(c.approvedAt)}` : ""}{pub.expiresAt ? ` · link geldig tot ${formatDateLong(pub.expiresAt)}` : ""}</span>
        <a href={`/r/${token}/pdf`} className={buttonClasses("secondary", "sm")} target="_blank" rel="noopener"><Download className="size-4" />Download PDF</a>
      </div>
      <ReportView data={{ title: c.title, typeLabel: c.typeLabel, clientName: c.client.name, periodLabel: c.period.label, code: c.code, version: c.version, approvedAt: c.approvedAt, blocks: c.blocks }}
        logoUrl={c.client.hasLogo ? `/r/${token}/logo` : null} images={images} />
    </article>
  );
}
