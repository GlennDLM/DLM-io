import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";
import { ensureDueNotifications } from "@/server/notifications";

/** Laatste meldingen voor het meldingencentrum (alleen eigen meldingen). */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return Response.json({ items: [], unread: 0 }, { status: 401 });
  await ensureDueNotifications(me.id);
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { name: true, avatarUpdatedAt: true, id: true } } } }),
    db.notification.count({ where: { userId: me.id, readAt: null } }),
  ]);
  return Response.json({
    unread,
    items: items.map((n) => ({
      id: n.id, type: n.type, title: n.title, body: n.body, href: n.href, read: !!n.readAt, createdAt: n.createdAt.toISOString(),
      actor: n.actor ? { name: n.actor.name, avatar: n.actor.avatarUpdatedAt ? `/api/avatar/${n.actor.id}?v=${n.actor.avatarUpdatedAt.getTime()}` : null } : null,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}
