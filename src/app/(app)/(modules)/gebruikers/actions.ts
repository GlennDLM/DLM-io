"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { issueToken } from "@/server/auth/actions";
import { revokeAllSessions } from "@/server/auth/session";
import { assertCanManageUser, assertNotLastSuperAdmin, isSuperAdminUser } from "@/server/auth/rules";
import { absoluteUrl, sendMail } from "@/server/mail";
import { sendInvite } from "@/server/employees";

// Uitnodigen en profielen bewerken gebeurt via Team (src/server/employees.ts).

export async function setUserStatus(id: string, status: "ACTIVE" | "BLOCKED" | "DEACTIVATED"): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    if (id === actor.id) throw new UserFacingError("Je kunt je eigen account niet blokkeren of deactiveren.");
    await assertCanManageUser(actor, id);
    const u = await db.user.findUnique({ where: { id } });
    if (!u) return { ok: false, message: "Deze gebruiker bestaat niet meer." };
    if (status !== "ACTIVE") await assertNotLastSuperAdmin(id);
    const next = status === "ACTIVE" && !u.passwordHash ? (u.email ? "INVITED" : "PREPARED") : status;
    await db.user.update({ where: { id }, data: { status: next, ...(status === "ACTIVE" ? { failedLoginCount: 0, lockedUntil: null } : {}) } });
    if (status !== "ACTIVE") await revokeAllSessions(id);
    const label = { ACTIVE: "geactiveerd", BLOCKED: "geblokkeerd", DEACTIVATED: "gedeactiveerd (uit dienst)", INVITED: "heropend als uitnodiging", PREPARED: "heropend als voorbereid profiel" }[next];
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
    if (!u || u.status === "BLOCKED" || u.status === "DEACTIVATED") throw new UserFacingError("Alleen voor voorbereide, uitgenodigde of actieve gebruikers.");
    if (u.status === "PREPARED" || u.status === "INVITED") {
      const r = await sendInvite(actor, id);
      revalidatePath("/gebruikers");
      return { ok: true, message: r.mailSent ? "Uitnodiging verstuurd per e-mail." : "Uitnodigingslink aangemaakt. Deel hem via een veilig kanaal.", data: r };
    }
    if (!u.email) throw new UserFacingError("Deze gebruiker heeft geen e-mailadres.");
    const type = "PASSWORD_RESET" as "INVITE" | "PASSWORD_RESET";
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
