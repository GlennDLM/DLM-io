import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hasPermission, mergePermissions, SUPER_ADMIN_KEY, type EffectivePermissions, type Permission, type Scope } from "@/lib/permissions";
import { findSession, readSessionToken } from "./session";
import { accessWindowOpen } from "./policy";

export type CurrentUser = {
  id: string; email: string; name: string; firstName: string; jobTitle: string | null; avatarUrl: string | null;
  phone: string | null; lastName: string;
  preferences: Record<string, unknown>;
  roles: { key: string; name: string }[];
  perms: EffectivePermissions;
  isSuperAdmin: boolean;
  totpEnabled: boolean;
  requiresTwoFactor: boolean;
  sessionId: string;
};

/** Huidige gebruiker voor dit verzoek (gecachet per request). null = niet (volledig) ingelogd. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  const s = await findSession(token);
  if (!s || s.mfaPending) return null;
  const u = await db.user.findUnique({
    where: { id: s.userId },
    include: { roles: { include: { role: { include: { permissions: true } } } } },
  });
  if (!u || u.status !== "ACTIVE" || !accessWindowOpen(u)) return null;

  // Sessie-activiteit bijwerken (hooguit eens per 5 minuten)
  if (Date.now() - s.lastSeenAt.getTime() > 5 * 60_000) {
    await db.session.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  }
  const roles = u.roles.map((r) => r.role).sort((a, b) => a.sortOrder - b.sortOrder);
  const isSuperAdmin = roles.some((r) => r.key === SUPER_ADMIN_KEY);
  return {
    id: u.id, email: u.email ?? "", name: u.name, firstName: u.firstName || u.name.split(" ")[0], lastName: u.lastName, phone: u.phone, jobTitle: u.jobTitle,
    avatarUrl: u.avatarUpdatedAt ? `/api/avatar/${u.id}?v=${u.avatarUpdatedAt.getTime()}` : null,
    preferences: (u.preferences && typeof u.preferences === "object" ? u.preferences : {}) as Record<string, unknown>,
    roles: roles.map((r) => ({ key: r.key, name: r.name })),
    perms: mergePermissions(roles.flatMap((r) => r.permissions), isSuperAdmin),
    isSuperAdmin,
    totpEnabled: !!u.totpEnabledAt,
    requiresTwoFactor: roles.some((r) => r.requiresTwoFactor),
    sessionId: s.id,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export const can = (u: CurrentUser, p: Permission, minScope?: Scope) => hasPermission(u.perms, p, minScope);

/** Voor pagina's: zonder recht een 404 (we verraden niet dat de pagina bestaat). */
export async function requirePagePermission(p: Permission | Permission[]): Promise<CurrentUser> {
  const u = await requireUser();
  const list = Array.isArray(p) ? p : [p];
  if (!list.some((x) => can(u, x))) notFound();
  return u;
}

export class ForbiddenError extends Error {
  constructor() { super("FORBIDDEN"); }
}

/** Voor serveracties: gooit ForbiddenError (af te vangen met guard()). */
export async function requireActionPermission(p: Permission): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u || !can(u, p)) throw new ForbiddenError();
  return u;
}

export const FORBIDDEN_MESSAGE = "Je hebt geen rechten voor deze actie.";
