import { PageHeader } from "@/components/ui/page-header";
import { PlanningNav } from "@/components/layout/planning-nav";
import { db } from "@/lib/db";
import { isoDay } from "@/lib/hours";
import { requirePagePermission } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { timeScopeWhere } from "@/server/hours";
import { avatarUrl } from "@/server/team";
import { ApprovalList } from "./approval-list";

export const metadata = { title: "Uren goedkeuren" };

export default async function ApproveHoursPage() {
  const me = await requirePagePermission("uren.goedkeuren");
  const scope = (await timeScopeWhere(me, "uren.goedkeuren"))!;
  const all = scopeFor(me, "uren.goedkeuren") === "alles";
  const entries = await db.timeEntry.findMany({
    where: { AND: [{ status: "PENDING" }, scope, all ? {} : { userId: { not: me.id } }] },
    orderBy: [{ userId: "asc" }, { date: "asc" }], take: 500,
    include: { user: { select: { id: true, name: true, avatarUpdatedAt: true } }, client: { select: { name: true } }, project: { select: { name: true } }, task: { select: { number: true, title: true } } },
  });
  const groups = [...new Map(entries.map((e) => [e.userId, e.user])).values()].map((u) => ({
    user: { id: u.id, name: u.name, avatar: avatarUrl(u) },
    entries: entries.filter((e) => e.userId === u.id).map((e) => ({
      id: e.id, date: isoDay(e.date), minutes: e.minutes, description: e.description, billable: e.billable,
      context: [e.task && `T-${String(e.task.number).padStart(4, "0")} ${e.task.title}`, e.project?.name, e.client?.name ?? (e.project ? null : "Intern")].filter(Boolean).join(" · "),
    })),
  }));
  return (
    <>
      <PageHeader title="Planning & uren" breadcrumbs={[{ label: "Planning & uren", href: "/uren" }, { label: "Uren goedkeuren" }]}
        description="Uren die wachten op goedkeuring binnen je bereik. Bij afkeuren krijgt de medewerker de reden te zien." />
      <PlanningNav user={me} active="goedkeuren" />
      <ApprovalList groups={groups} />
    </>
  );
}
