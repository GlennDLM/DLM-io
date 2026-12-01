import { PageHeader } from "@/components/ui/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { SUPER_ADMIN_KEY } from "@/lib/permissions";
import { RolesEditor } from "./roles-editor";

export const metadata = { title: "Rollen & rechten" };

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ rol?: string }> }) {
  const me = await requirePagePermission("rollen.bekijken");
  const roles = await db.role.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { permissions: true, _count: { select: { users: true } } } });
  const rolKey = (await searchParams).rol;
  const sel = roles.find((r) => r.key === rolKey) ?? roles.find((r) => r.key !== SUPER_ADMIN_KEY) ?? roles[0];
  const ownPerms = me.isSuperAdmin ? null : Object.fromEntries(me.perms.map);
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Rollen & rechten" }]} />
      <SettingsNav user={me} active="rollen" />
      <RolesEditor
        roles={roles.map((r) => ({ id: r.id, key: r.key, name: r.name, description: r.description ?? "", isSystem: r.isSystem, isAdditional: r.isAdditional, requiresTwoFactor: r.requiresTwoFactor, users: r._count.users,
          permissions: Object.fromEntries(r.permissions.map((p) => [p.permission, p.scope])) }))}
        selectedKey={sel?.key}
        canEdit={can(me, "rollen.bewerken")} canCreate={can(me, "rollen.aanmaken")} canDelete={can(me, "rollen.verwijderen")}
        canSecurity={can(me, "beveiliging.bewerken")} isSuperAdmin={me.isSuperAdmin} ownPerms={ownPerms}
      />
    </>
  );
}
