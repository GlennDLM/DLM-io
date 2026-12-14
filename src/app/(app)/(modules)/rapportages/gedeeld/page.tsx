import Link from "next/link";
import { Share2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listShares } from "@/server/reports";
import { ShareRowActions } from "./share-actions";

export const metadata = { title: "Gedeelde rapportages" };

export default async function SharedPage() {
  const me = await requirePagePermission("rapportages.bekijken");
  const rows = await listShares(me);
  const canRevoke = can(me, "rapportages.publiceren");
  return (
    <>
      <PageHeader title="Gedeeld" breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: "Gedeeld" }]}
        description="Alle links die met klanten zijn gedeeld: wie, wanneer, hoe vaak bekeken en of de link nog werkt." />
      <Card>
        <DataTable caption="Gedeelde links" rows={rows} rowKey={(s) => s.id}
          empty={<EmptyState icon={Share2} title="Nog niets gedeeld" description="Keur een rapportage goed en deel hem via een beveiligde link." />}
          columns={[
            { key: "report", header: "Rapportage", cell: (s) => <Link href={`/rapportages/${s.report.id}`} className="block"><span className="block font-medium hover:text-accent">{s.report.title}</span><span className="block text-xs text-muted">{s.report.code} · versie {s.version} · {s.client.name}</span></Link> },
            { key: "to", header: "Ontvangers", cell: (s) => s.recipients.length ? s.recipients.join(", ") : <span className="text-subtle">via link</span>, hideOnMobile: true },
            { key: "at", header: "Gedeeld", cell: (s) => <><span className="block">{formatDateTime(s.at)}</span><span className="block text-xs text-muted">door {s.by}{s.expiresAt ? ` · tot ${formatDateLong(s.expiresAt)}` : ""}</span></>, hideOnMobile: true },
            { key: "views", header: "Bekeken", cell: (s) => <>{s.views}×{s.downloads ? <span className="block text-xs text-muted">{s.downloads}× PDF</span> : null}</>, hideOnMobile: true },
            { key: "state", header: "Status", cell: (s) => s.state === "active" ? <Badge tone="success">Actief</Badge> : <Badge>{s.state === "revoked" ? "Ingetrokken" : "Verlopen"}</Badge> },
            { key: "actions", header: "", align: "right", cell: (s) => s.state === "active" ? <ShareRowActions id={s.id} url={s.url} canRevoke={canRevoke} /> : null },
          ]} />
      </Card>
    </>
  );
}
