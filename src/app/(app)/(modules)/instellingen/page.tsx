import { History } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getCompanySettings } from "@/server/settings";
import { CompanyForm } from "./company-form";
import { QuoteSettingsForm } from "./quote-settings-form";
import { ToolsManager } from "./tools-manager";
import { redirect, notFound } from "next/navigation";
import { can, requireUser } from "@/server/auth/current-user";
import { SettingsNav, firstSettingsHref } from "@/components/layout/settings-nav";

export const metadata = { title: "Instellingen" };

export default async function SettingsPage() {
  const user = await requireUser();
  if (!can(user, "instellingen.bekijken")) {
    const href = firstSettingsHref(user);
    if (href && href !== "/instellingen") redirect(href);
    notFound();
  }
  const canEdit = can(user, "instellingen.bewerken");
  const canTools = can(user, "tools.bekijken");
  const [settings, tools, log, roles, disciplines] = await Promise.all([
    getCompanySettings(),
    db.externalTool.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, url: true, description: true, icon: true, sortOrder: true, isActive: true, category: true, kind: true, openMode: true, roleIds: true, disciplineIds: true } }),
    db.auditLog.findMany({ where: { entityType: { in: ["company_settings", "external_tool"] } }, orderBy: { occurredAt: "desc" }, take: 15 }),
    db.role.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.discipline.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);

  return (
    <>
      <PageHeader title="Instellingen" description="Algemene bedrijfsgegevens, standaarden en externe tools."
        breadcrumbs={[{ label: "Instellingen" }]} />
      <SettingsNav user={user} active="instellingen" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
        <Card>
          <CardHeader title="Bedrijfsgegevens" description="Worden later gebruikt op offertes, rapportages en in het klantportaal." />
          <CardBody><CompanyForm settings={settings} readOnly={!canEdit} /></CardBody>
        </Card>
        <Card id="offertes" className="scroll-mt-20">
          <CardHeader title="Offertes en contracten" description="Standaarden voor nieuwe offertes, contractsignalen en de intake. Bestaande offertes veranderen niet mee." />
          <CardBody><QuoteSettingsForm settings={settings} readOnly={!canEdit} /></CardBody>
        </Card>
        </div>
        <div className="space-y-6">
          {canTools && <Card id="tools" className="scroll-mt-20">
            <CardHeader title="Tools" description="Interne en externe hulpmiddelen in het menu en op de pagina Tools. Bepaal per tool wie hem ziet en hoe hij opent." />
            <CardBody><ToolsManager tools={tools} roles={roles.map((r) => ({ value: r.id, label: r.name }))} disciplines={disciplines.map((d) => ({ value: d.id, label: d.name }))} canCreate={can(user, "tools.aanmaken")} canEdit={can(user, "tools.bewerken")} canDelete={can(user, "tools.verwijderen")} /></CardBody>
          </Card>}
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
