"use server";

import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { preferencesPatchSchema, readPreferences, SCHEME_COOKIE, THEME_COOKIE } from "@/lib/preferences";
import { getCurrentUser } from "@/server/auth/current-user";

/** Slaat (een deel van) de voorkeuren op en zet de weergavecookies. */
export async function savePreferences(patch: unknown): Promise<{ ok: boolean }> {
  const me = await getCurrentUser();
  if (!me) return { ok: false };
  const parsed = preferencesPatchSchema.safeParse(patch);
  if (!parsed.success) return { ok: false };
  const next = readPreferences({ ...me.preferences, ...parsed.data });
  await db.user.update({ where: { id: me.id }, data: { preferences: next as unknown as Prisma.InputJsonValue } });
  const jar = await cookies();
  const opts = { path: "/", sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 365 };
  jar.set(THEME_COOKIE, next.theme, opts);
  jar.set(SCHEME_COOKIE, next.scheme, opts);
  return { ok: true };
}
