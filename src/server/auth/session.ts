import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { newToken, sha256 } from "./crypto";
import { POLICY } from "./policy";

export const SESSION_COOKIE = "dlm_session";
const DAY = 86_400_000;

async function clientInfo() {
  const h = await headers();
  return {
    ipAddress: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}

/** Maakt een sessie en zet het cookie (httpOnly, secure online, SameSite=Lax). */
export async function createSession(userId: string, opts: { mfaPending?: boolean } = {}) {
  const token = newToken();
  const now = Date.now();
  const expiresAt = new Date(now + (opts.mfaPending ? POLICY.mfaChallengeMinutes * 60_000 : POLICY.sessionMaxDays * DAY));
  await db.session.create({ data: { userId, tokenHash: sha256(token), mfaPending: !!opts.mfaPending, expiresAt, ...(await clientInfo()) } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    secure: env.APP_ENV !== "development",
  });
}

export async function readSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** Haalt de (geldige of nog-niet-2FA-bevestigde) sessie op, zonder gebruikerscontroles. */
export async function findSession(token: string) {
  const s = await db.session.findUnique({ where: { tokenHash: sha256(token) } });
  if (!s || s.revokedAt) return null;
  const now = Date.now();
  if (s.expiresAt.getTime() < now) return null;
  if (!s.mfaPending && now - s.lastSeenAt.getTime() > POLICY.sessionIdleDays * DAY) return null;
  return s;
}

export async function revokeCurrentSession() {
  const token = await readSessionToken();
  if (token) await db.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
  (await cookies()).delete(SESSION_COOKIE);
}

export async function revokeAllSessions(userId: string, exceptSessionId?: string) {
  await db.session.updateMany({ where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) }, data: { revokedAt: new Date() } });
}
