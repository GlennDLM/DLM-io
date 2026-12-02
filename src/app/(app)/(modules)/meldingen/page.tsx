import { Bell } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth/current-user";
import { ensureDueNotifications } from "@/server/notifications";
import { NotificationList } from "./notification-list";

export const metadata = { title: "Meldingen" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const me = await requireUser();
  await ensureDueNotifications(me.id);
  const unreadOnly = (await searchParams).filter === "ongelezen";
  const items = await db.notification.findMany({
    where: { userId: me.id, ...(unreadOnly ? { readAt: null } : {}) },
    orderBy: { createdAt: "desc" }, take: 200,
    include: { actor: { select: { id: true, name: true, avatarUpdatedAt: true } } },
  });
  const unread = await db.notification.count({ where: { userId: me.id, readAt: null } });
  return (
    <>
      <PageHeader title="Meldingen" breadcrumbs={[{ label: "Mijn werk", href: "/mijn-werk" }, { label: "Meldingen" }]}
        description="Toewijzingen, @vermeldingen, reacties en deadlines. E-mailmeldingen stel je in via Mijn account." />
      <NotificationList unread={unread} unreadOnly={unreadOnly}
        items={items.map((n) => ({
          id: n.id, title: n.title, body: n.body, href: n.href, read: !!n.readAt, createdAt: n.createdAt.toISOString(),
          actor: n.actor ? { name: n.actor.name, avatar: n.actor.avatarUpdatedAt ? `/api/avatar/${n.actor.id}?v=${n.actor.avatarUpdatedAt.getTime()}` : null } : null,
        }))}
        empty={<Card><EmptyState icon={Bell} title={unreadOnly ? "Geen ongelezen meldingen" : "Nog geen meldingen"} description="Toewijzingen, @vermeldingen en deadlines verschijnen hier." /></Card>} />
    </>
  );
}
