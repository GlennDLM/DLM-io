"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { emailSchema } from "@/server/auth/policy";
import { issueToken } from "@/server/auth/actions";
import { revokeAllSessions } from "@/server/auth/session";
import { assertCanAssignRoles, assertCanManageUser, assertNotLastSuperAdmin, isSuperAdminUser } from "@/server/auth/rules";
import { absoluteUrl, sendMail } from "@/server/mail";
import { SUPER_ADMIN_KEY } from "@/lib/permissions";

const optDate = z.string().trim().transform((v) => (v ? new Date(v + "T00:00:00") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum");

const userSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in").max(120),
  jobTitle: z.string().trim().max(120).transform((v) => v || null),
  baseRole: z.string().min(1, "Kies een basisrol"),
  extraRoles: z.array(z.string()).default([]),
  accessStartsAt: optDate,
  accessEndsAt: optDate,
}).refine((v) => !v.accessStartsAt || !v.accessEndsAt || v.accessEndsAt >= v.accessStartsAt, { message: "Einddatum ligt voor de startdatum", path: ["accessEndsAt"] });

function parseUserForm(fd: FormData) {
  return userSchema.safeParse({ ...Object.fromEntries(fd), extraRoles: fd.getAll("extraRoles").map(String) });
}

/** Einddatum = einde van die dag (toegang geldt de hele laatste dag). */
const endOfDay = (d: Date | null) => (d ? new Date(d.getTime() + 86_399_000) : null);

type LinkResult = ActionResult<{ link: string; mailSent: boolean }>;

export async function inviteUser(_p: LinkResult, fd: FormData): Promise<LinkResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.aanmaken");
    const email = emailSchema.safeParse(fd.get("email"));
    const parsed = parseUserForm(fd);
    if (!email.success || !parsed.success) {
      return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { ...(email.success ? {} : { email: "Ongeldig e-mailadres" }), ...(parsed.success ? {} : zodFieldErrors(parsed.error)) } };
    }
    const v = parsed.data;
    const roleIds = [v.baseRole, ...v.extraRoles.filter((r) => r !== v.baseRole)];
    const roles = await assertCanAssignRoles(actor, roleIds);
    if (roles.find((r) => r.id === v.baseRole)?.isAdditional) throw new UserFacingError("Kies een basisrol (geen aanvullende rol).");
    if (await db.user.findUnique({ where: { email: email.data } })) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { email: "Er bestaat al een gebruiker met dit e-mailadres" } };

    const user = await db.user.create({
      data: {
        email: email.data, name: v.name, jobTitle: v.jobTitle, status: "INVITED",
        accessStartsAt: v.accessStartsAt, accessEndsAt: endOfDay(v.accessEndsAt),
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
      },
    });
    const token = await issueToken(user.id, "INVITE", actor.id);
    const link = await absoluteUrl(`/uitnodiging/${token}`);
    const { sent } = await sendMail(user.email, "Uitnodiging voor De Leo Media Workspace",
      `Hallo ${user.name},\n\n${actor.name} heeft je uitgenodigd voor de De Leo Media Workspace.\nActiveer je account via deze link (7 dagen geldig):\n${link}\n`);
    await writeAudit({ action: "user.invite", entityType: "user", entityId: user.id, actor, ipAddress: await clientIp(),
      summary: `${user.name} uitgenodigd (${roles.map((r) => r.name).join(", ")})${sent ? " – e-mail verstuurd" : ""}` });
    revalidatePath("/gebruikers");
    return { ok: true, message: sent ? `Uitnodiging verstuurd naar ${user.email}.` : "Gebruiker aangemaakt. Deel de uitnodigingslink.", data: { link, mailSent: sent } };
  });
}

export async function updateUser(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    const id = String(fd.get("id"));
    await assertCanManageUser(actor, id);
    const parsed = parseUserForm(fd);
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const v = parsed.data;
    const before = await db.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } });
    if (!before) return { ok: false, message: "Deze gebruiker bestaat niet meer." };

    const roleIds = [v.baseRole, ...v.extraRoles.filter((r) => r !== v.baseRole)];
    const oldIds = before.roles.map((r) => r.roleId).sort();
    const rolesChanged = JSON.stringify(oldIds) !== JSON.stringify([...roleIds].sort());
    let roleNames = before.roles.map((r) => r.role.name);
    if (rolesChanged) {
      await requireActionPermission("gebruikers.toewijzen");
      const roles = await assertCanAssignRoles(actor, roleIds);
      if (roles.find((r) => r.id === v.baseRole)?.isAdditional) throw new UserFacingError("Kies een basisrol (geen aanvullende rol).");
      const losesSuper = before.roles.some((r) => r.role.key === SUPER_ADMIN_KEY) && !roles.some((r) => r.key === SUPER_ADMIN_KEY);
      if (losesSuper) await assertNotLastSuperAdmin(id);
      // Rollen die de actor zelf niet mag toekennen, mag hij ook niet afnemen
      await assertCanAssignRoles(actor, before.roles.map((r) => r.roleId).filter((r) => !roleIds.includes(r)));
      roleNames = roles.map((r) => r.name);
    }
    const data = { name: v.name, jobTitle: v.jobTitle, accessStartsAt: v.accessStartsAt, accessEndsAt: endOfDay(v.accessEndsAt) };
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data });
      if (rolesChanged) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: id, roleId })) });
      }
      const changes = diff(before as unknown as Record<string, unknown>, data as Record<string, unknown>, ["name", "jobTitle"]);
      if (rolesChanged) changes.rollen = { van: before.roles.map((r) => r.role.name).join(", "), naar: roleNames.join(", ") };
      if (String(before.accessEndsAt) !== String(data.accessEndsAt)) changes.toegangTot = { van: before.accessEndsAt, naar: data.accessEndsAt };
      await writeAudit({ action: rolesChanged ? "security.roles_assigned" : "user.update", entityType: "user", entityId: id, actor, changes, summary: `Gebruiker ${v.name} bijgewerkt` }, tx);
    });
    revalidatePath("/gebruikers");
    return { ok: true, message: "Gebruiker bijgewerkt." };
  });
}

export async function setUserStatus(id: string, status: "ACTIVE" | "BLOCKED" | "DEACTIVATED"): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    if (id === actor.id) throw new UserFacingError("Je kunt je eigen account niet blokkeren of deactiveren.");
    await assertCanManageUser(actor, id);
    const u = await db.user.findUnique({ where: { id } });
    if (!u) return { ok: false, message: "Deze gebruiker bestaat niet meer." };
    if (status !== "ACTIVE") await assertNotLastSuperAdmin(id);
    const next = status === "ACTIVE" && !u.passwordHash ? "INVITED" : status;
    await db.user.update({ where: { id }, data: { status: next, ...(status === "ACTIVE" ? { failedLoginCount: 0, lockedUntil: null } : {}) } });
    if (status !== "ACTIVE") await revokeAllSessions(id);
    const label = { ACTIVE: "geactiveerd", BLOCKED: "geblokkeerd", DEACTIVATED: "gedeactiveerd (uit dienst)", INVITED: "heropend als uitnodiging" }[next];
    await writeAudit({ action: `security.user_${next.toLowerCase()}`, entityType: "user", entityId: id, actor, ipAddress: await clientIp(), summary: `${u.name} ${label}` });
    revalidatePath("/gebruikers");
    return { ok: true, message: `${u.name} is ${label}.` };
  });
}

/** Nieuwe uitnodigingslink (uitgenodigd) of herstellink (actief) aanmaken om zelf te delen. */
export async function createAccessLink(id: string): Promise<ActionResult<{ link: string; mailSent: boolean }>> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    await assertCanManageUser(actor, id);
    const u = await db.user.findUnique({ where: { id } });
    if (!u || (u.status !== "INVITED" && u.status !== "ACTIVE")) throw new UserFacingError("Alleen voor uitgenodigde of actieve gebruikers.");
    const type = u.status === "INVITED" ? "INVITE" : "PASSWORD_RESET";
    const token = await issueToken(id, type, actor.id);
    const link = await absoluteUrl(type === "INVITE" ? `/uitnodiging/${token}` : `/wachtwoord-herstellen/${token}`);
    const { sent } = await sendMail(u.email, type === "INVITE" ? "Uitnodiging voor De Leo Media Workspace" : "Wachtwoord herstellen – De Leo Media Workspace",
      `Hallo ${u.name},\n\n${type === "INVITE" ? "Activeer je account" : "Stel een nieuw wachtwoord in"} via deze link:\n${link}\n`);
    await writeAudit({ action: type === "INVITE" ? "user.invite_renewed" : "auth.reset_link_created", entityType: "user", entityId: id, actor, ipAddress: await clientIp(),
      summary: type === "INVITE" ? `Nieuwe uitnodigingslink voor ${u.name}` : `Herstellink aangemaakt voor ${u.name}` });
    return { ok: true, message: sent ? "Link verstuurd per e-mail." : "Link aangemaakt. Deel hem via een veilig kanaal.", data: { link, mailSent: sent } };
  });
}

export async function revokeUserSessions(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    await assertCanManageUser(actor, id);
    await revokeAllSessions(id);
    await writeAudit({ action: "security.sessions_revoked", entityType: "user", entityId: id, actor, ipAddress: await clientIp(), summary: "Alle sessies van gebruiker beëindigd" });
    return { ok: true, message: "Alle sessies zijn beëindigd." };
  });
}

/** 2FA resetten (bijv. telefoon kwijt). Alleen met beveiligingsrechten. */
export async function resetUserTwoFactor(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("beveiliging.bewerken");
    if (!actor.isSuperAdmin && (await isSuperAdminUser(id))) throw new UserFacingError("Alleen een super admin kan dit voor een super admin doen.");
    const u = await db.user.update({ where: { id }, data: { totpEnabledAt: null, totpSecretEnc: null, recoveryCodes: [] } });
    await revokeAllSessions(id);
    await writeAudit({ action: "security.2fa_reset", entityType: "user", entityId: id, actor, ipAddress: await clientIp(), summary: `Tweestapsverificatie van ${u.name} gereset` });
    revalidatePath("/gebruikers");
    return { ok: true, message: "Tweestapsverificatie gereset. De gebruiker stelt die bij de volgende login opnieuw in." };
  });
}
