"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/server/auth/current-user";
import { clientIp, guard } from "@/server/auth/guard";
import { decrypt, encrypt, hashPassword, verifyPassword } from "@/server/auth/crypto";
import { passwordSchema } from "@/server/auth/policy";
import { revokeAllSessions } from "@/server/auth/session";
import { newRecoveryCodes, newTotpSecret, verifyTotp } from "@/server/auth/totp";
import { fullName } from "@/lib/organization";

const actorOf = (u: { id: string; name: string }) => ({ id: u.id, name: u.name });

export async function updateProfile(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    const parsed = z.object({
      firstName: z.string().trim().min(1, "Vul je voornaam in").max(60),
      lastName: z.string().trim().max(80),
      phone: z.string().trim().max(30).transform((v) => v || null).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer"),
    }).safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const name = fullName(parsed.data.firstName, parsed.data.lastName);
    await db.user.update({ where: { id: me.id }, data: { ...parsed.data, name } });
    await writeAudit({ action: "user.profile_update", entityType: "user", entityId: me.id, actor: actorOf(me), summary: "Eigen profiel bijgewerkt",
      changes: { ...(name !== me.name ? { naam: { van: me.name, naar: name } } : {}), ...(parsed.data.phone !== me.phone ? { telefoon: { van: me.phone, naar: parsed.data.phone } } : {}) } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Profiel opgeslagen." };
  });
}

export async function changePassword(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    const parsed = z.object({ current: z.string().min(1, "Vul je huidige wachtwoord in"), password: passwordSchema, confirm: z.string() })
      .refine((v) => v.password === v.confirm, { message: "De wachtwoorden komen niet overeen", path: ["confirm"] })
      .safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!u.passwordHash || !(await verifyPassword(u.passwordHash, parsed.data.current)))
      return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { current: "Huidig wachtwoord klopt niet" } };
    await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
    await revokeAllSessions(me.id, me.sessionId);
    await writeAudit({ action: "auth.password_changed", entityType: "user", entityId: me.id, actor: actorOf(me), summary: "Wachtwoord gewijzigd (andere sessies beëindigd)", ipAddress: await clientIp() });
    return { ok: true, message: "Wachtwoord gewijzigd. Je bent op andere apparaten uitgelogd." };
  });
}

export async function revokeSession(sessionId: string): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    if (sessionId === me.sessionId) return { ok: false, message: "Gebruik Uitloggen om deze sessie te beëindigen." };
    const res = await db.session.updateMany({ where: { id: sessionId, userId: me.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!res.count) return { ok: false, message: "Deze sessie bestaat niet meer." };
    await writeAudit({ action: "auth.session_revoked", entityType: "session", entityId: sessionId, actor: actorOf(me), summary: "Eigen sessie op ander apparaat beëindigd", ipAddress: await clientIp() });
    revalidatePath("/account");
    return { ok: true, message: "Sessie beëindigd." };
  });
}

/** Start (of hergebruik) een nog niet bevestigde 2FA-sleutel. Wordt aangeroepen vanuit de pagina. */
export async function ensurePendingTotpSecret(userId: string): Promise<string> {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.totpSecretEnc && !u.totpEnabledAt) return decrypt(u.totpSecretEnc);
  const secret = newTotpSecret();
  await db.user.update({ where: { id: userId }, data: { totpSecretEnc: encrypt(secret), totpEnabledAt: null } });
  return secret;
}

export async function enableTotp(_p: ActionResult<{ codes: string[] }>, fd: FormData): Promise<ActionResult<{ codes: string[] }>> {
  return guard(async () => {
    const me = await requireUser();
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (u.totpEnabledAt) return { ok: false, message: "Tweestapsverificatie staat al aan." };
    if (!u.totpSecretEnc) return { ok: false, message: "Vernieuw de pagina en probeer het opnieuw." };
    if (!verifyTotp(decrypt(u.totpSecretEnc), String(fd.get("code") ?? "")))
      return { ok: false, message: "Deze code klopt niet. Controleer of de tijd op je telefoon klopt en probeer de nieuwste code.", fieldErrors: { code: "Onjuiste code" } };
    const { codes, hashes } = newRecoveryCodes();
    await db.user.update({ where: { id: me.id }, data: { totpEnabledAt: new Date(), recoveryCodes: hashes } });
    await writeAudit({ action: "auth.2fa_enabled", entityType: "user", entityId: me.id, actor: actorOf(me), summary: "Tweestapsverificatie ingeschakeld", ipAddress: await clientIp() });
    return { ok: true, message: "Tweestapsverificatie is ingeschakeld.", data: { codes } };
  });
}

export async function disableTotp(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    if (me.requiresTwoFactor) return { ok: false, message: "Voor jouw rol is tweestapsverificatie verplicht." };
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!u.passwordHash || !(await verifyPassword(u.passwordHash, String(fd.get("password") ?? ""))))
      return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { password: "Wachtwoord klopt niet" } };
    await db.user.update({ where: { id: me.id }, data: { totpEnabledAt: null, totpSecretEnc: null, recoveryCodes: [] } });
    await writeAudit({ action: "auth.2fa_disabled", entityType: "user", entityId: me.id, actor: actorOf(me), summary: "Tweestapsverificatie uitgeschakeld", ipAddress: await clientIp() });
    revalidatePath("/account");
    return { ok: true, message: "Tweestapsverificatie is uitgeschakeld." };
  });
}

export async function regenerateRecoveryCodes(_p: ActionResult<{ codes: string[] }>, fd: FormData): Promise<ActionResult<{ codes: string[] }>> {
  return guard(async () => {
    const me = await requireUser();
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!u.totpEnabledAt) return { ok: false, message: "Schakel eerst tweestapsverificatie in." };
    if (!u.passwordHash || !(await verifyPassword(u.passwordHash, String(fd.get("password") ?? ""))))
      return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { password: "Wachtwoord klopt niet" } };
    const { codes, hashes } = newRecoveryCodes();
    await db.user.update({ where: { id: me.id }, data: { recoveryCodes: hashes } });
    await writeAudit({ action: "auth.recovery_regenerated", entityType: "user", entityId: me.id, actor: actorOf(me), summary: "Nieuwe herstelcodes aangemaakt", ipAddress: await clientIp() });
    return { ok: true, message: "Nieuwe herstelcodes aangemaakt. De oude werken niet meer.", data: { codes } };
  });
}
