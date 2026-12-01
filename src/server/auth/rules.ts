import "server-only";
import { db } from "@/lib/db";
import { exceedingPermissions, PERMISSION_MODULES, SUPER_ADMIN_KEY } from "@/lib/permissions";
import type { CurrentUser } from "./current-user";
import { UserFacingError } from "./guard";

const labelOf = (perm: string) => {
  const [mod, act] = perm.split(".");
  return `${PERMISSION_MODULES.find((m) => m.key === mod)?.label ?? mod} – ${act}`;
};

/** Mag de actor deze rollen toekennen? (super admin alleen door super admin; nooit meer rechten dan de actor zelf heeft) */
export async function assertCanAssignRoles(actor: CurrentUser, roleIds: string[]) {
  const roles = await db.role.findMany({ where: { id: { in: roleIds } }, include: { permissions: true } });
  if (roles.length !== roleIds.length) throw new UserFacingError("Een of meer rollen bestaan niet (meer).");
  if (roles.some((r) => r.key === SUPER_ADMIN_KEY) && !actor.isSuperAdmin) throw new UserFacingError("Alleen een super admin kan de rol super admin toekennen.");
  const over = exceedingPermissions(actor.perms, roles.flatMap((r) => r.permissions));
  if (over.length) throw new UserFacingError(`Je kunt geen rechten toekennen die je zelf niet hebt (${over.slice(0, 3).map(labelOf).join(", ")}${over.length > 3 ? " …" : ""}).`);
  return roles;
}

export async function isSuperAdminUser(userId: string) {
  return (await db.userRole.count({ where: { userId, role: { key: SUPER_ADMIN_KEY } } })) > 0;
}

/** Alleen een super admin mag een (andere) super admin wijzigen. */
export async function assertCanManageUser(actor: CurrentUser, targetId: string) {
  if (!actor.isSuperAdmin && (await isSuperAdminUser(targetId))) throw new UserFacingError("Alleen een super admin kan een super admin wijzigen.");
}

/** De laatste actieve super admin mag niet worden geblokkeerd, gedeactiveerd of gedegradeerd. */
export async function assertNotLastSuperAdmin(targetId: string) {
  if (!(await isSuperAdminUser(targetId))) return;
  const others = await db.user.count({ where: { id: { not: targetId }, status: "ACTIVE", roles: { some: { role: { key: SUPER_ADMIN_KEY } } } } });
  if (others === 0) throw new UserFacingError("Dit is de laatste actieve super admin. Maak eerst iemand anders super admin.");
}
