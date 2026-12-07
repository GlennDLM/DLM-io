import { PageHeader } from "@/components/ui/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { RatesManager } from "./rates-manager";

export const metadata = { title: "Tarieven" };

/** Uurtarieven centraal; per klant kan een afwijkend tarief gelden (masterplan §16.3). */
export default async function RatesPage() {
  const me = await requirePagePermission("financien.bekijken");
  const [rates, clients] = await Promise.all([
    db.hourlyRate.findMany({ orderBy: [{ isDefault: "desc" }, { name: "asc" }], include: { _count: { select: { clients: true, looseHours: true } } } }),
    db.client.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, rateId: true } }),
  ]);
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Tarieven" }]} />
      <SettingsNav user={me} active="tarieven" />
      <RatesManager canEdit={can(me, "financien.bewerken")}
        rates={rates.map((r) => ({ id: r.id, name: r.name, cents: r.cents, isDefault: r.isDefault, isActive: r.isActive, clients: r._count.clients, used: r._count.looseHours }))}
        clients={clients} />
    </>
  );
}
