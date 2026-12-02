import { PageHeader } from "@/components/ui/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import type { Domain } from "@/lib/navigation";
import { OrgManager } from "./org-manager";

export const metadata = { title: "Organisatie" };

export default async function OrganisationPage() {
  const me = await requirePagePermission("instellingen.bekijken");
  const [departments, disciplines] = await Promise.all([
    db.department.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { users: true } } } }),
    db.discipline.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { users: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Organisatie" }]} />
      <SettingsNav user={me} active="organisatie" />
      <OrgManager canEdit={can(me, "instellingen.bewerken")}
        departments={departments.map((d) => ({ id: d.id, name: d.name, sortOrder: d.sortOrder, users: d._count.users }))}
        disciplines={disciplines.map((d) => ({ id: d.id, name: d.name, sortOrder: d.sortOrder, domain: d.domain as Domain | null, users: d._count.users }))} />
    </>
  );
}
