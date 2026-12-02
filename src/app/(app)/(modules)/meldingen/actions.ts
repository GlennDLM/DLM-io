"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/action-result";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/tasks";
import { requireUser } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";

export async function markRead(id: string): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    await db.notification.updateMany({ where: { id, userId: me.id, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/meldingen");
    return { ok: true, message: "" };
  });
}

export async function markAllRead(): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    const n = await db.notification.updateMany({ where: { userId: me.id, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/", "layout");
    return { ok: true, message: n.count ? "Alles gemarkeerd als gelezen." : "Er waren geen ongelezen meldingen." };
  });
}

/** Persoonlijke e-mailvoorkeuren per soort melding (in-app meldingen komen altijd). */
export async function saveNotificationPrefs(email: Record<string, boolean>): Promise<ActionResult> {
  return guard(async () => {
    const me = await requireUser();
    const keys = Object.keys(NOTIFICATION_TYPES) as NotificationType[];
    const parsed = z.record(z.string(), z.boolean()).safeParse(email);
    if (!parsed.success) return { ok: false, message: "Ongeldige invoer." };
    const clean = Object.fromEntries(keys.map((k) => [k, !!parsed.data[k]]));
    const u = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { preferences: true } });
    const prefs = (u.preferences && typeof u.preferences === "object" ? u.preferences : {}) as Record<string, unknown>;
    await db.user.update({ where: { id: me.id }, data: { preferences: { ...prefs, notifications: { email: clean } } } });
    revalidatePath("/account");
    return { ok: true, message: "Meldingsvoorkeuren opgeslagen." };
  });
}
