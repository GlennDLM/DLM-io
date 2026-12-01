import { History } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getCompanySettings } from "@/server/settings";
import { CompanyForm } from "./company-form";
import { ToolsManager } from "./tools-manager";

export const metadata = { title: "Instellingen" };

export default async function SettingsPage() {
  const [settings, tools, log] = await Promise.all([
    getCompanySettings(),
    db.externalTool.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, url: true, description: true, icon: true, sortOrder: true, isActive: true } }),
    db.auditLog.findMany({ orderBy: { occurredAt: "desc" }, take: 15 }),
  ]);

  return (
    <>
      <PageHeader title="Instellingen" description="Algemene bedrijfsgegevens, standaarden en externe tools."
        breadcrumbs={[{ label: "Systeem" }, { label: "Instellingen" }]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Bedrijfsgegevens" description="Worden later gebruikt op offertes, rapportages en in het klantportaal." />
          <CardBody><CompanyForm settings={settings} /></CardBody>
        </Card>
        <div className="space-y-6">
          <Card id="tools" className="scroll-mt-20">
            <CardHeader title="Tools" description="Externe hulpmiddelen die in het menu onder Tools verschijnen. Ze blijven extern draaien en openen in een nieuw tabblad." />
            <CardBody><ToolsManager tools={tools} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Wijzigingshistorie" description="Recente wijzigingen in instellingen. Dit logboek kan niet worden bewerkt of gewist." />
            <div>
              <DataTable rows={log} rowKey={(r) => r.id} caption="Wijzigingshistorie"
                empty={<EmptyState icon={History} title="Nog geen wijzigingen" description="Iedere wijziging in de instellingen wordt hier vastgelegd." />}
                columns={[
                  { key: "when", header: "Moment", className: "whitespace-nowrap tabular text-muted", cell: (r) => formatDateTime(r.occurredAt) },
                  { key: "what", header: "Wijziging", cell: (r) => r.summary },
                  { key: "who", header: "Door", hideOnMobile: true, className: "text-muted", cell: (r) => r.actorLabel },
                ]} />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
