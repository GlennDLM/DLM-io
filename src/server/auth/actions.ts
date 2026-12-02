"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { SUPER_ADMIN_KEY } from "@/lib/permissions";
import { burnPasswordCheck, decrypt, hashPassword, newToken, safeEqualHex, sha256, verifyPassword } from "./crypto";
import { createSession, findSession, readSessionToken, revokeAllSessions, revokeCurrentSession } from "./session";
import { accessWindowOpen, emailSchema, isLocked, passwordSchema, POLICY } from "./policy";
import { verifyTotp } from "./totp";
import { clientIp, guard, safeReturnPath, UserFacingError } from "./guard";
import { fixedUrl, mailConfigured, sendMail } from "@/server/mail";

const GENERIC_LOGIN_ERROR = "E-mailadres of wachtwoord klopt niet.";

async function registerFailure(user: { id: string; name: string; failedLoginCount: number }, reason: string) {
  const count = user.failedLoginCount + 1;
  const lock = count >= POLICY.maxFailedLogins;
  await db.user.update({
    where: { id: user.id },
    data: { failedLoginCount: lock ? 0 : count, lockedUntil: lock ? new Date(Date.now() + POLICY.lockMinutes * 60_000) : undefined },
  });
  await writeAudit({ action: lock ? "auth.locked" : "auth.login_failed", entityType: "user", entityId: user.id, actor: { id: user.id, name: user.name },
    summary: lock ? `Account ${POLICY.lockMinutes} minuten geblokkeerd na ${POLICY.maxFailedLogins} mislukte pogingen` : `Mislukte inlogpoging (${reason})`, ipAddress: await clientIp() });
}

/** Stap 1: e-mail + wachtwoord. */
export async function login(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Vul je wachtwoord in").max(200) }).safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Vul je e-mailadres en wachtwoord in.", fieldErrors: zodFieldErrors(parsed.error) };
    const { email, password } = parsed.data;
    const user = await db.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) { await burnPasswordCheck(password); return { ok: false, message: GENERIC_LOGIN_ERROR }; }
    if (isLocked(user)) return { ok: false, message: `Te veel mislukte pogingen. Probeer het over ${POLICY.lockMinutes} minuten opnieuw.` };
    const okPw = await verifyPassword(user.passwordHash, password);
    if (!okPw) { await registerFailure(user, "onjuist wachtwoord"); return { ok: false, message: GENERIC_LOGIN_ERROR }; }
    if (user.status !== "ACTIVE") return { ok: false, message: user.status === "INVITED" ? "Rond eerst je uitnodiging af via de link in de uitnodiging." : "Dit account is niet actief. Neem contact op met een beheerder." };
    if (!accessWindowOpen(user)) return { ok: false, message: "Je toegang is (nog) niet geldig. Neem contact op met je begeleider of een beheerder." };

    await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
    const back = safeReturnPath(fd.get("terug"));
    if (user.totpEnabledAt) {
      await createSession(user.id, { mfaPending: true });
      redirect(`/login/2fa${back !== "/" ? `?terug=${encodeURIComponent(back)}` : ""}`);
    }
    await createSession(user.id);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAudit({ action: "auth.login", entityType: "user", entityId: user.id, actor: { id: user.id, name: user.name }, summary: "Ingelogd", ipAddress: await clientIp() });
    redirect(back);
  });
}

/** Stap 2: 6-cijferige code of herstelcode. */
export async function verifyTwoFactor(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const token = await readSessionToken();
    const s = token ? await findSession(token) : null;
    if (!s || !s.mfaPending) return { ok: false, message: "Je sessie is verlopen. Log opnieuw in." };
    const user = await db.user.findUnique({ where: { id: s.userId } });
    if (!user?.totpSecretEnc || !user.totpEnabledAt || user.status !== "ACTIVE") return { ok: false, message: "Log opnieuw in." };
    if (isLocked(user)) return { ok: false, message: `Te veel mislukte pogingen. Probeer het over ${POLICY.lockMinutes} minuten opnieuw.` };

    const code = String(fd.get("code") ?? "").trim();
    let ok = verifyTotp(decrypt(user.totpSecretEnc), code);
    let usedRecovery = false;
    if (!ok && code.replace("-", "").length === 10) {
      const hashes = (user.recoveryCodes as string[] | null) ?? [];
      const h = sha256(code.replace("-", "").toUpperCase());
      const match = hashes.find((x) => safeEqualHex(x, h));
      if (match) {
        ok = true; usedRecovery = true;
        await db.user.update({ where: { id: user.id }, data: { recoveryCodes: hashes.filter((x) => x !== match) } });
      }
    }
    if (!ok) { await registerFailure(user, "onjuiste 2FA-code"); return { ok: false, message: "Deze code klopt niet. Probeer de nieuwste code uit je app.", fieldErrors: { code: "Onjuiste code" } }; }

    // Tussensessie intrekken en een volledige sessie met nieuw token uitgeven (tokenrotatie)
    await db.session.update({ where: { id: s.id }, data: { revokedAt: new Date() } });
    await createSession(user.id);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), failedLoginCount: 0 } });
    await writeAudit({ action: "auth.login", entityType: "user", entityId: user.id, actor: { id: user.id, name: user.name },
      summary: usedRecovery ? "Ingelogd met herstelcode" : "Ingelogd (met tweestapsverificatie)", ipAddress: await clientIp() });
    redirect(safeReturnPath(fd.get("terug")));
  });
}

export async function logout() {
  await revokeCurrentSession();
  redirect("/login?uitgelogd=1");
}

/** Wachtwoord vergeten: altijd dezelfde melding (verraadt niet of een adres bestaat). */
export async function requestPasswordReset(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const email = emailSchema.safeParse(fd.get("email"));
    if (!email.success) return { ok: false, message: "Vul een geldig e-mailadres in.", fieldErrors: { email: "Ongeldig e-mailadres" } };
    const user = await db.user.findUnique({ where: { email: email.data } });
    if (user?.email && user.status === "ACTIVE" && mailConfigured()) {
      const token = await issueToken(user.id, "PASSWORD_RESET");
      await sendMail(user.email, "Wachtwoord herstellen – De Leo Media Workspace",
        `Hallo ${user.name},\n\nVia deze link stel je een nieuw wachtwoord in (${POLICY.resetHours} uur geldig):\n${fixedUrl(`/wachtwoord-herstellen/${token}`)}\n\nHeb je dit niet aangevraagd? Dan kun je deze e-mail negeren.`);
      await writeAudit({ action: "auth.reset_requested", entityType: "user", entityId: user.id, actor: { id: user.id, name: user.name }, summary: "Wachtwoordherstel aangevraagd", ipAddress: await clientIp() });
    }
    return {
      ok: true,
      message: mailConfigured()
        ? "Als dit adres bij ons bekend is, ontvang je binnen enkele minuten een e-mail met een herstellink."
        : "E-mail is nog niet ingesteld. Vraag een beheerder om een herstellink voor je aan te maken.",
    };
  });
}

/** Eenmalig token aanmaken (alleen de hash wordt opgeslagen). Eerdere open tokens van hetzelfde type vervallen. */
export async function issueToken(userId: string, type: "INVITE" | "PASSWORD_RESET", createdById?: string) {
  const token = newToken();
  const ms = type === "INVITE" ? POLICY.inviteDays * 86_400_000 : POLICY.resetHours * 3_600_000;
  await db.$transaction([
    db.authToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
    db.authToken.create({ data: { userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ms), createdById } }),
  ]);
  return token;
}

async function consumeToken(token: string, type: "INVITE" | "PASSWORD_RESET") {
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!t || t.type !== type || t.usedAt || t.expiresAt < new Date()) return null;
  return t;
}

const newPasswordSchema = z.object({ password: passwordSchema, confirm: z.string() }).refine((v) => v.password === v.confirm, { message: "De wachtwoorden komen niet overeen", path: ["confirm"] });

export async function resetPassword(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const parsed = newPasswordSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const t = await consumeToken(String(fd.get("token")), "PASSWORD_RESET");
    if (!t || t.user.status !== "ACTIVE") return { ok: false, message: "Deze herstellink is ongeldig of verlopen. Vraag een nieuwe aan." };
    await db.$transaction([
      db.user.update({ where: { id: t.userId }, data: { passwordHash: await hashPassword(parsed.data.password), failedLoginCount: 0, lockedUntil: null } }),
      db.authToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    ]);
    await revokeAllSessions(t.userId);
    await writeAudit({ action: "auth.password_reset", entityType: "user", entityId: t.userId, actor: { id: t.userId, name: t.user.name }, summary: "Wachtwoord hersteld via herstellink (alle sessies beëindigd)", ipAddress: await clientIp() });
    redirect("/login?hersteld=1");
  });
}

export async function acceptInvite(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const parsed = newPasswordSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const t = await consumeToken(String(fd.get("token")), "INVITE");
    if (!t || t.user.status !== "INVITED") return { ok: false, message: "Deze uitnodiging is ongeldig of verlopen. Vraag een beheerder om een nieuwe." };
    if (t.user.email && parsed.data.password.toLowerCase().includes(t.user.email.split("@")[0])) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { password: "Gebruik niet je e-mailadres in je wachtwoord" } };
    await db.$transaction([
      db.user.update({ where: { id: t.userId }, data: { passwordHash: await hashPassword(parsed.data.password), status: "ACTIVE", lastLoginAt: new Date() } }),
      db.authToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    ]);
    await createSession(t.userId);
    await writeAudit({ action: "auth.invite_accepted", entityType: "user", entityId: t.userId, actor: { id: t.userId, name: t.user.name }, summary: "Uitnodiging geaccepteerd en account geactiveerd", ipAddress: await clientIp() });
    redirect("/");
  });
}

/** Eerste super admin aanmaken. Alleen mogelijk zolang er nog geen gebruikers zijn. */
export async function setupFirstAdmin(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    if ((await db.user.count()) > 0) return { ok: false, message: "De setup is al afgerond." };
    if (env.APP_ENV !== "development") {
      if (!env.SETUP_TOKEN) return { ok: false, message: "Setup is uitgeschakeld: stel eerst SETUP_TOKEN in." };
      const given = String(fd.get("setupToken") ?? "");
      if (!safeEqualHex(sha256(given), sha256(env.SETUP_TOKEN))) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { setupToken: "Onjuiste setupcode" } };
    }
    const parsed = z.object({ name: z.string().trim().min(2, "Vul je naam in").max(120), email: emailSchema }).and(newPasswordSchema).safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const role = await db.role.findUnique({ where: { key: SUPER_ADMIN_KEY } });
    if (!role) throw new UserFacingError("Rollen ontbreken. Voer eerst de seed uit (npm run db:seed).");
    const user = await db.user.create({
      data: { name: parsed.data.name, firstName: parsed.data.name.split(" ")[0], lastName: parsed.data.name.split(" ").slice(1).join(" "), email: parsed.data.email, status: "ACTIVE", passwordHash: await hashPassword(parsed.data.password), lastLoginAt: new Date(), roles: { create: { roleId: role.id } } },
    });
    await createSession(user.id);
    await writeAudit({ action: "security.setup", entityType: "user", entityId: user.id, actor: { id: user.id, name: user.name }, summary: "Eerste super admin aangemaakt via setup", ipAddress: await clientIp() });
    redirect("/account/tweestapsverificatie");
  });
}
