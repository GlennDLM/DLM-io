import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { canSeeCost, listServices, tiersToText } from "@/server/services";
import { ServicesManager } from "./services-manager";

export const metadata = { title: "Diensten" };

export default async function ServicesPage() {
  const me = await requirePagePermission("diensten.bekijken");
  const [services, disciplines, templates, settings, onboardingTemplates] = await Promise.all([
    listServices(me),
    db.discipline.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.projectTemplate.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.companySettings.findUnique({ where: { id: "default" }, select: { defaultVatRate: true } }),
    db.onboardingTemplate.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHeader title="Diensten" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Diensten" }]}
        description="De diensten- en productenbibliotheek: de basis voor offertes. Prijzen excl. btw." />
      <ServicesManager
        services={services.map((s) => ({ ...s, tiersText: tiersToText(s.tiers) }))}
        disciplines={disciplines.map((d) => ({ value: d.id, label: d.name }))} templates={templates.map((t) => ({ value: t.id, label: t.name }))} onboardingTemplates={onboardingTemplates.map((t) => ({ value: t.id, label: t.name }))}
        canCreate={can(me, "diensten.aanmaken")} canEdit={can(me, "diensten.bewerken")} canDelete={can(me, "diensten.verwijderen")}
        showCost={canSeeCost(me)} defaultVat={settings?.defaultVatRate ?? 21} />
    </>
  );
}
