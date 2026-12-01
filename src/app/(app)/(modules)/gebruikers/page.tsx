import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { exceedingPermissions, SUPER_ADMIN_KEY } from "@/lib/permissions";
import { mailConfigured } from "@/server/mail";
import { UsersManager } from "./users-manager";

export const metadata = { title: "Gebruikers" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ uitnodigen?: string }> }) {
  const me = await requirePagePermission("gebruikers.bekijken");
  const [users, roles] = await Promise.all([
    db.user.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }], include: { roles: { include: { role: true } } } }),
    db.role.findMany({ orderBy: { sortOrder: "asc" }, include: { permissions: true } }),
  ]);
  const roleOptions = roles.map((r) => ({
    id: r.id, key: r.key, name: r.name, isAdditional: r.isAdditional, description: r.description ?? "",
    // Alleen rollen tonen die deze beheerder mag toekennen
    assignable: me.isSuperAdmin || (r.key !== SUPER_ADMIN_KEY && exceedingPermissions(me.perms, r.permissions).length === 0),
  }));
  const now = new Date();
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Gebruikers" }]} />
      <SettingsNav user={me} active="gebruikers" />
      <Card>
        <UsersManager
          currentUserId={me.id}
          openInvite={(await searchParams).uitnodigen === "1"}
          mailConfigured={mailConfigured()}
          perms={{ create: can(me, "gebruikers.aanmaken"), edit: can(me, "gebruikers.bewerken"), assign: can(me, "gebruikers.toewijzen"), reset2fa: can(me, "beveiliging.bewerken"), superAdmin: me.isSuperAdmin }}
          roles={roleOptions}
          users={users.map((u) => ({
            id: u.id, name: u.name, email: u.email, jobTitle: u.jobTitle, status: u.status,
            roleIds: u.roles.sort((a, b) => a.role.sortOrder - b.role.sortOrder).map((r) => r.roleId),
            isSuperAdmin: u.roles.some((r) => r.role.key === SUPER_ADMIN_KEY),
            totp: !!u.totpEnabledAt,
            locked: !!u.lockedUntil && u.lockedUntil > now,
            lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
            accessStartsAt: u.accessStartsAt?.toISOString() ?? null,
            accessEndsAt: u.accessEndsAt?.toISOString() ?? null,
            expired: !!u.accessEndsAt && u.accessEndsAt < now,
          }))}
        />
      </Card>
    </>
  );
}
