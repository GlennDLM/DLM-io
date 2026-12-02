import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { EMAIL_DEFAULTS, NOTIFICATION_TYPES, formatTaskNumber, isoDay, todayAmsterdam, type NotificationType } from "@/lib/tasks";
import { fixedUrl, mailConfigured, sendMail } from "@/server/mail";

export type NewNotification = {
  userId: string; type: NotificationType; title: string; body?: string | null; href?: string | null;
  actorId?: string | null; dedupeKey?: string | null;
};

/** E-mailvoorkeuren van een gebruiker (users.preferences.notifications.email). */
export function emailPrefs(preferences: unknown): Record<NotificationType, boolean> {
  const raw = (preferences as { notifications?: { email?: Record<string, unknown> } } | null)?.notifications?.email ?? {};
  const out = { ...EMAIL_DEFAULTS };
  for (const k of Object.keys(NOTIFICATION_TYPES) as NotificationType[]) if (typeof raw[k] === "boolean") out[k] = raw[k] as boolean;
  return out;
}

/**
 * Meldingen aanmaken. Nooit voor jezelf; dubbele (zelfde dedupeKey) worden overgeslagen.
 * Wie e-mail voor dit type aan heeft staat (en als er een mailprovider is), krijgt ook een e-mail.
 * E-mail gaat ná het opslaan en een mislukte e-mail breekt de handeling niet af.
 */
export async function notify(list: NewNotification[], tx: Prisma.TransactionClient = db): Promise<NewNotification[]> {
  const unique = new Map<string, NewNotification>();
  for (const n of list) {
    if (n.actorId && n.actorId === n.userId) continue;
    const key = `${n.userId}|${n.href ?? ""}|${n.type}`;
    if (!unique.has(key)) unique.set(key, n);
  }
  const created: NewNotification[] = [];
  for (const n of unique.values()) {
    if (n.dedupeKey && (await tx.notification.findUnique({ where: { dedupeKey: n.dedupeKey } }))) continue;
    await tx.notification.create({ data: { userId: n.userId, type: n.type, title: n.title, body: n.body ?? null, href: n.href ?? null, actorId: n.actorId ?? null, dedupeKey: n.dedupeKey ?? null } });
    created.push(n);
  }
  return created;
}

/** E-mails versturen voor zojuist aangemaakte meldingen (aanroepen ná de transactie). */
export async function emailNotifications(list: NewNotification[]) {
  if (!list.length || !mailConfigured()) return;
  const users = await db.user.findMany({ where: { id: { in: [...new Set(list.map((n) => n.userId))] }, status: "ACTIVE" }, select: { id: true, email: true, preferences: true } });
  await Promise.all(list.map(async (n) => {
    const u = users.find((x) => x.id === n.userId);
    if (!u?.email || !emailPrefs(u.preferences)[n.type]) return;
    const link = n.href ? `\n\nBekijken: ${fixedUrl(n.href)}` : "";
    await sendMail(u.email, n.title, `${n.title}${n.body ? `\n\n${n.body}` : ""}${link}\n\nJe e-mailmeldingen pas je aan via Mijn account.`);
  }));
}

/**
 * Deadline-meldingen zonder achtergrondtaak: bij het openen van de Workspace worden voor de
 * eigen open taken eenmalig meldingen gemaakt (deadline vandaag/morgen, of verlopen).
 */
export async function ensureDueNotifications(userId: string) {
  const today = todayAmsterdam();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const tasks = await db.task.findMany({
    where: { assigneeId: userId, deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] }, dueDate: { not: null, lte: tomorrow } },
    select: { id: true, number: true, title: true, dueDate: true },
    take: 50,
  });
  if (!tasks.length) return;
  const created = await notify(tasks.map((t) => {
    const overdue = t.dueDate! < today;
    return {
      userId, type: overdue ? "task.overdue" as const : "task.due" as const,
      title: overdue ? `Deadline verlopen: ${t.title}` : `Deadline ${isoDay(t.dueDate!) === isoDay(today) ? "vandaag" : "morgen"}: ${t.title}`,
      body: formatTaskNumber(t.number), href: `/taken/${t.id}`,
      dedupeKey: overdue ? `overdue:${t.id}:${isoDay(t.dueDate!)}` : `due:${t.id}:${isoDay(t.dueDate!)}`,
    };
  }));
  await emailNotifications(created);
}

export async function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}
