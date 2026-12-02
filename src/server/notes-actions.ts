"use server";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";

/** Persoonlijke notities (alleen zichtbaar voor de gebruiker zelf; niet in het logboek). */
export async function savePersonalNotes(text: string): Promise<{ ok: boolean; savedAt?: string }> {
  const me = await getCurrentUser();
  if (!me || typeof text !== "string" || text.length > 10_000) return { ok: false };
  await db.user.update({ where: { id: me.id }, data: { personalNotes: text } });
  return { ok: true, savedAt: new Date().toISOString() };
}
