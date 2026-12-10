import Link from "next/link";
import { LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { BLOCK_TYPES, reportTypeLabel } from "@/lib/reports";
import { requirePagePermission } from "@/server/auth/current-user";
import { listTemplates } from "@/server/reports";
import { NewTemplateButton } from "./template-ui";

export const metadata = { title: "Rapportagesjablonen" };

export default async function TemplatesPage() {
  await requirePagePermission("instellingen.bewerken");
  const rows = await listTemplates();
  return (
    <>
      <PageHeader title="Sjablonen" breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: "Sjablonen" }]}
        description="Vaste opbouw per soort rapportage. Wijzigingen gelden voor nieuwe rapportages; bestaande blijven zoals ze zijn."
        actions={<NewTemplateButton />} />
      <Card>
        <DataTable caption="Sjablonen" rows={rows} rowKey={(t) => t.id}
          empty={<EmptyState icon={LayoutTemplate} title="Nog geen sjablonen" />}
          columns={[
            { key: "name", header: "Sjabloon", cell: (t) => (
              <Link href={`/rapportages/sjablonen/${t.id}`} className="block min-w-0">
                <span className="block font-medium hover:text-accent">{t.name}</span>
                {t.description && <span className="block text-xs text-muted">{t.description}</span>}
              </Link>
            ) },
            { key: "type", header: "Type", cell: (t) => reportTypeLabel(t.type), hideOnMobile: true },
            { key: "blocks", header: "Blokken", cell: (t) => <span title={t.blocks.map((b) => b.title || BLOCK_TYPES[b.type].label).join(", ")}>{t.blocks.length}</span>, hideOnMobile: true },
            { key: "use", header: "Gebruikt", cell: (t) => `${t.reports} rapportage${t.reports === 1 ? "" : "s"}${t.schedules ? ` · ${t.schedules} planning` : ""}`, hideOnMobile: true },
            { key: "active", header: "Status", cell: (t) => t.isActive ? <Badge tone="success">Actief</Badge> : <Badge>Inactief</Badge> },
          ]} />
      </Card>
    </>
  );
}
