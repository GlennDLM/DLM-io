import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { emailSchema } from "@/server/auth/policy";
import { issueToken } from "@/server/auth/actions";
import { assertCanAssignRoles, assertNotLastSuperAdmin } from "@/server/auth/rules";
import { UserFacingError } from "@/server/auth/guard";
import type { CurrentUser } from "@/server/auth/current-user";
import { absoluteUrl, sendMail } from "@/server/mail";
import { SUPER_ADMIN_KEY } from "@/lib/permissions";
import { CURRENT_EMPLOYEES, fullName, hoursToMinutes } from "@/lib/organization";

const optText = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const optDate = z.string().trim().transform((v) => (v ? new Date(v + "T00:00:00") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum");
const optId = z.string().trim().transform((v) => v || null);

export const employeeSchema = z.object({
  firstName: z.string().trim().min(1, "Vul een voornaam in").max(60),
  lastName: z.string().trim().max(80),
  email: z.string().trim().toLowerCase().transform((v) => v || null).refine((v) => v === null || emailSchema.safeParse(v).success, "Ongeldig e-mailadres"),
  phone: optText(30).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer"),
  jobTitle: optText(120),
  departmentId: optId,
  managerId: optId,
  supervisorId: optId,
  weeklyHours: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const m = hoursToMinutes(v);
    if (m === null || m < 0 || m > 60 * 60) { ctx.addIssue({ code: "custom", message: "Vul een aantal uren tussen 0 en 60 in" }); return z.NEVER; }
    return m;
  }),
  workDays: z.array(z.coerce.number().int().min(1).max(7)).default([]),
  disciplineIds: z.array(z.string()).default([]),
  accessStartsAt: optDate,
  accessEndsAt: optDate,
  baseRole: z.string().min(1, "Kies een basisrol"),
  extraRoles: z.array(z.string()).default([]),
}).refine((v) => !v.accessStartsAt || !v.accessEndsAt || v.accessEndsAt >= v.accessStartsAt, { message: "Einddatum ligt voor de startdatum", path: ["accessEndsAt"] });

export type EmployeeInput = z.infer<typeof employeeSchema>;

export function parseEmployeeForm(fd: FormData) {
  return employeeSchema.safeParse({
    ...Object.fromEntries(fd),
    workDays: fd.getAll("workDays").map(String),
    disciplineIds: fd.getAll("disciplineIds").map(String),
    extraRoles: fd.getAll("extraRoles").map(String),
  });
}

/** Einddatum = einde van die dag (toegang geldt de hele laatste dag). */
const endOfDay = (d: Date | null) => (d ? new Date(d.getTime() + 86_399_000) : null);
const profileData = (v: EmployeeInput) => ({
  firstName: v.firstName, lastName: v.lastName, name: fullName(v.firstName, v.lastName), email: v.email, phone: v.phone,
  jobTitle: v.jobTitle, departmentId: v.departmentId, managerId: v.managerId, supervisorId: v.supervisorId,
  weeklyMinutes: v.weeklyHours, workDays: [...new Set(v.workDays)].sort(), accessStartsAt: v.accessStartsAt, accessEndsAt: endOfDay(v.accessEndsAt),
});

async function checkRefs(v: EmployeeInput, selfId?: string) {
  if (v.managerId && v.managerId === selfId) throw new UserFacingError("Iemand kan niet zijn eigen leidinggevende zijn.");
  if (v.supervisorId && v.supervisorId === selfId) throw new UserFacingError("Iemand kan niet zijn eigen begeleider zijn.");
  if (v.email && (await db.user.findFirst({ where: { email: v.email, ...(selfId ? { id: { not: selfId } } : {}) } }))) {
    throw new FieldError("email", "Er bestaat al een medewerker met dit e-mailadres");
  }
}

/** Fout die bij een specifiek veld getoond moet worden. */
export class FieldError extends Error { constructor(public field: string, message: string) { super(message); } }

async function rolesFor(actor: CurrentUser, v: EmployeeInput) {
  const roleIds = [v.baseRole, ...v.extraRoles.filter((r) => r !== v.baseRole)];
  const roles = await assertCanAssignRoles(actor, roleIds);
  if (roles.find((r) => r.id === v.baseRole)?.isAdditional) throw new UserFacingError("Kies een basisrol (geen aanvullende rol).");
  return { roleIds, roles };
}

/** Nieuwe medewerker. Met `invite` en een e-mailadres wordt direct een uitnodiging gemaakt. */
export async function createEmployee(actor: CurrentUser, v: EmployeeInput, invite: boolean) {
  await checkRefs(v);
  const { roleIds, roles } = await rolesFor(actor, v);
  if (invite && !v.email) throw new FieldError("email", "Vul een e-mailadres in om uit te nodigen");
  const user = await db.user.create({
    data: {
      ...profileData(v), status: invite ? "INVITED" : "PREPARED",
      roles: { create: roleIds.map((roleId) => ({ roleId })) },
      disciplines: { create: [...new Set(v.disciplineIds)].map((disciplineId) => ({ disciplineId })) },
    },
  });
  await writeAudit({ action: "user.create", entityType: "user", entityId: user.id, actor, summary: `Medewerker ${user.name} toegevoegd (${roles.map((r) => r.name).join(", ")})` });
  const link = invite ? await sendInvite(actor, user.id) : null;
  return { user, link };
}

export async function updateEmployee(actor: CurrentUser, id: string, v: EmployeeInput, canAssign: boolean) {
  const before = await db.user.findUnique({ where: { id }, include: { roles: { include: { role: true } }, disciplines: true } });
  if (!before) throw new UserFacingError("Deze medewerker bestaat niet meer.");
  if (!actor.isSuperAdmin && before.roles.some((r) => r.role.key === SUPER_ADMIN_KEY)) throw new UserFacingError("Alleen een super admin kan een super admin wijzigen.");
  if (before.status !== "PREPARED" && before.email && !v.email) throw new FieldError("email", "Een (uitgenodigd) account heeft een e-mailadres nodig");
  await checkRefs(v, id);

  const newRoleIds = [v.baseRole, ...v.extraRoles.filter((r) => r !== v.baseRole)];
  const rolesChanged = JSON.stringify(before.roles.map((r) => r.roleId).sort()) !== JSON.stringify([...newRoleIds].sort());
  let roleNames = before.roles.map((r) => r.role.name);
  if (rolesChanged) {
    if (!canAssign) throw new UserFacingError("Je hebt geen rechten om rollen toe te wijzen.");
    const { roles } = await rolesFor(actor, v);
    if (before.roles.some((r) => r.role.key === SUPER_ADMIN_KEY) && !roles.some((r) => r.key === SUPER_ADMIN_KEY)) await assertNotLastSuperAdmin(id);
    await assertCanAssignRoles(actor, before.roles.map((r) => r.roleId).filter((r) => !newRoleIds.includes(r)));
    roleNames = roles.map((r) => r.name);
  }
  const data = profileData(v);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data });
    await tx.userDiscipline.deleteMany({ where: { userId: id } });
    if (v.disciplineIds.length) await tx.userDiscipline.createMany({ data: [...new Set(v.disciplineIds)].map((disciplineId) => ({ userId: id, disciplineId })) });
    if (rolesChanged) {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({ data: newRoleIds.map((roleId) => ({ userId: id, roleId })) });
    }
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>,
      ["name", "email", "phone", "jobTitle", "departmentId", "managerId", "supervisorId", "weeklyMinutes"]);
    if (rolesChanged) changes.rollen = { van: before.roles.map((r) => r.role.name).join(", "), naar: roleNames.join(", ") };
    await writeAudit({ action: rolesChanged ? "security.roles_assigned" : "user.update", entityType: "user", entityId: id, actor, changes, summary: `Medewerker ${data.name} bijgewerkt` }, tx);
  });
}

/** Uitnodiging (nieuw of opnieuw) voor een voorbereide of uitgenodigde medewerker. */
export async function sendInvite(actor: CurrentUser, id: string) {
  const u = await db.user.findUnique({ where: { id } });
  if (!u) throw new UserFacingError("Deze medewerker bestaat niet meer.");
  if (u.status !== "PREPARED" && u.status !== "INVITED") throw new UserFacingError("Deze medewerker heeft al een actief account.");
  if (!u.email) throw new UserFacingError("Vul eerst een e-mailadres in bij het profiel.");
  if (u.status === "PREPARED") await db.user.update({ where: { id }, data: { status: "INVITED" } });
  const token = await issueToken(id, "INVITE", actor.id);
  const link = await absoluteUrl(`/uitnodiging/${token}`);
  const { sent } = await sendMail(u.email, "Uitnodiging voor De Leo Media Workspace",
    `Hallo ${u.firstName || u.name},\n\n${actor.name} heeft je uitgenodigd voor de De Leo Media Workspace.\nActiveer je account via deze link (7 dagen geldig):\n${link}\n`);
  await writeAudit({ action: "user.invite", entityType: "user", entityId: id, actor, summary: `Uitnodiging voor ${u.name}${sent ? " (per e-mail verstuurd)" : ""}` });
  return { link, mailSent: sent };
}

/**
 * Zet de huidige medewerkers (masterplan §3) klaar als voorbereid profiel. Slaat namen over die al
 * bestaan en rollen die de beheerder niet mag toekennen. Veilig om vaker uit te voeren.
 */
export async function prepareCurrentEmployees(actor: CurrentUser) {
  const [departments, disciplines, roles, existing] = await Promise.all([
    db.department.findMany(), db.discipline.findMany(), db.role.findMany({ include: { permissions: true } }), db.user.findMany({ select: { id: true, name: true } }),
  ]);
  const byName = new Map(existing.map((u) => [u.name.toLowerCase(), u.id]));
  const created: string[] = [], skipped: string[] = [];
  for (const e of CURRENT_EMPLOYEES) {
    const name = fullName(e.firstName, e.lastName);
    if (byName.has(name.toLowerCase())) { skipped.push(`${name} (bestaat al)`); continue; }
    const roleIds = e.roles.map((k) => roles.find((r) => r.key === k)?.id).filter((x): x is string => !!x);
    try { await assertCanAssignRoles(actor, roleIds); } catch { skipped.push(`${name} (rol niet toe te kennen)`); continue; }
    let dept = departments.find((d) => d.name === e.department);
    if (!dept) { dept = await db.department.create({ data: { name: e.department } }); departments.push(dept); }
    const u = await db.user.create({
      data: {
        name, firstName: e.firstName, lastName: e.lastName, jobTitle: e.jobTitle, status: "PREPARED", departmentId: dept.id,
        workDays: [1, 2, 3, 4, 5],
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
        disciplines: { create: e.disciplines.map((k) => disciplines.find((d) => d.key === k)?.id).filter((x): x is string => !!x).map((disciplineId) => ({ disciplineId })) },
      },
    });
    byName.set(name.toLowerCase(), u.id);
    created.push(name);
  }
  // Leidinggevenden koppelen (pas nu bestaan alle profielen)
  for (const e of CURRENT_EMPLOYEES) {
    if (!e.manager) continue;
    const id = byName.get(fullName(e.firstName, e.lastName).toLowerCase());
    const managerId = byName.get(e.manager.toLowerCase());
    if (id && managerId) await db.user.updateMany({ where: { id, managerId: null }, data: { managerId } });
  }
  if (created.length) await writeAudit({ action: "user.prepare", entityType: "user", actor, summary: `${created.length} huidige medewerkers voorbereid: ${created.join(", ")}` });
  return { created, skipped };
}
