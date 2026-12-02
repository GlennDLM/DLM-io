import "server-only";
import { db } from "@/lib/db";
import { exceedingPermissions, SUPER_ADMIN_KEY } from "@/lib/permissions";
import { can, type CurrentUser } from "@/server/auth/current-user";

/** Keuzelijsten voor het medewerkerformulier. */
export async function employeeFormOptions(me: CurrentUser) {
  const [departments, disciplines, people, roles] = await Promise.all([
    db.department.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.discipline.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.user.findMany({ where: { status: { not: "DEACTIVATED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.role.findMany({ orderBy: { sortOrder: "asc" }, include: { permissions: true } }),
  ]);
  return {
    departments: departments.map((d) => ({ id: d.id, name: d.name })),
    disciplines: disciplines.map((d) => ({ id: d.id, name: d.name, domain: d.domain as "social" | "web" | "content" | null })),
    people,
    roles: roles.map((r) => ({
      id: r.id, key: r.key, name: r.name, isAdditional: r.isAdditional,
      assignable: me.isSuperAdmin || (r.key !== SUPER_ADMIN_KEY && exceedingPermissions(me.perms, r.permissions).length === 0),
    })),
    canAssign: can(me, "gebruikers.toewijzen"),
  };
}
export type EmployeeFormOptions = Awaited<ReturnType<typeof employeeFormOptions>>;

export const avatarUrl = (u: { id: string; avatarUpdatedAt: Date | null }) =>
  u.avatarUpdatedAt ? `/api/avatar/${u.id}?v=${u.avatarUpdatedAt.getTime()}` : null;

/** Mag deze kijker werkgegevens (uren, werkdagen, data) en accountgegevens van iemand zien? */
export const canSeeWorkDetails = (me: CurrentUser, userId: string) => me.id === userId || can(me, "gebruikers.bekijken");
