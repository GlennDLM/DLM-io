import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { DUE_BUCKETS, dueBucket, isoDay, todayAmsterdam, type DueBucket } from "@/lib/tasks";
import { can, requireUser } from "@/server/auth/current-user";
import { ensureDueNotifications } from "@/server/notifications";
import { TASK_ORDER, TASK_ROW_INCLUDE, taskFormOptions, toTaskRow } from "@/server/tasks";
import { NewTaskButton, QuickAdd, TaskRow } from "../taken/task-ui";

export const metadata = { title: "Mijn werk" };

/** Persoonlijk werkoverzicht: eigen open taken per deadline, wat ter controle staat en recente meldingen. */
export default async function MyWorkPage() {
  const me = await requireUser();
  const canTasks = can(me, "taken.bekijken");
  await ensureDueNotifications(me.id);
  const today = todayAmsterdam();
  const [mine, review, waiting, notifications, doneThisWeek, options] = await Promise.all([
    canTasks ? db.task.findMany({ where: { assigneeId: me.id, deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] } }, include: TASK_ROW_INCLUDE, orderBy: TASK_ORDER, take: 300 }) : [],
    // Taken die ik heb uitgezet en die nu ter controle staan
    canTasks ? db.task.findMany({ where: { createdById: me.id, deletedAt: null, status: "REVIEW", NOT: { assigneeId: me.id } }, include: TASK_ROW_INCLUDE, orderBy: { updatedAt: "desc" }, take: 20 }) : [],
    canTasks ? db.task.count({ where: { assigneeId: me.id, deletedAt: null, status: { in: ["WAITING_CLIENT", "WAITING_COLLEAGUE"] } } }) : 0,
    db.notification.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 8 }),
    canTasks ? db.task.count({ where: { assigneeId: me.id, deletedAt: null, status: "DONE", completedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }) : 0,
    can(me, "taken.aanmaken") ? taskFormOptions(me) : null,
  ]);
  const todayIso = isoDay(today);
  const rows = mine.map(toTaskRow);
  const groups = (Object.keys(DUE_BUCKETS) as DueBucket[]).map((b) => ({ key: b, label: DUE_BUCKETS[b], items: rows.filter((r) => dueBucket(r.dueDate ? new Date(`${r.dueDate}T00:00:00Z`) : null, today) === b) })).filter((g) => g.items.length);
  const overdue = groups.find((g) => g.key === "overdue")?.items.length ?? 0;
  const dueToday = groups.find((g) => g.key === "today")?.items.length ?? 0;

  return (
    <>
      <PageHeader title="Mijn werk" breadcrumbs={[{ label: "Mijn werk" }]} description="Je taken, wat op je wacht en je meldingen op één plek."
        actions={options ? <NewTaskButton options={options} /> : undefined} />
      {canTasks && (
        <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { l: "Open taken", v: rows.length, tone: "" },
            { l: "Te laat", v: overdue, tone: overdue ? "text-danger" : "" },
            { l: "Vandaag", v: dueToday, tone: dueToday ? "text-warning" : "" },
            { l: "Afgerond (7 dagen)", v: doneThisWeek, tone: "text-success" },
          ].map((x) => (
            <Card key={x.l} className="px-4 py-3"><dt className="text-xs text-muted">{x.l}</dt><dd className={cn("text-2xl font-semibold tabular", x.tone)}>{x.v}</dd></Card>
          ))}
        </dl>
      )}
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {canTasks ? (
            <Card>
              <CardHeader title="Mijn taken" description={waiting ? `${waiting} ${waiting === 1 ? "taak wacht" : "taken wachten"} op een collega of de klant.` : undefined}
                actions={<Link href="/taken" className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline">Alle taken<ArrowRight className="size-3.5" /></Link>} />
              {options && <div className="px-4 pb-3"><QuickAdd /></div>}
              {groups.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="Geen open taken" description="Alles is af. Nieuwe taken die je krijgt, verschijnen hier." />
              ) : groups.map((g) => (
                <section key={g.key} aria-label={g.label}>
                  <h3 className={cn("border-t border-border bg-surface-2/40 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider", g.key === "overdue" ? "text-danger" : "text-subtle")}>{g.label} · {g.items.length}</h3>
                  <ul className="divide-y divide-border">{g.items.map((t) => <TaskRow key={t.id} t={t} today={todayIso} showAssignee={false} />)}</ul>
                </section>
              ))}
            </Card>
          ) : (
            <Card><EmptyState icon={CheckCircle2} title="Geen takenmodule" description="Je rol heeft geen toegang tot taken." /></Card>
          )}
          {review.length > 0 && (
            <Card>
              <CardHeader title="Ter controle bij jou" description="Taken die je hebt uitgezet en die klaarstaan om te bekijken." />
              <ul className="divide-y divide-border border-t border-border">{review.map((t) => <TaskRow key={t.id} t={toTaskRow(t)} today={todayIso} />)}</ul>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader title="Recente meldingen" actions={<Link href="/meldingen" className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline">Alle<ArrowRight className="size-3.5" /></Link>} />
          {notifications.length === 0 ? <EmptyState icon={Bell} title="Geen meldingen" description="Toewijzingen, @vermeldingen en deadlines verschijnen hier." /> : (
            <ul className="divide-y divide-border border-t border-border">
              {notifications.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/meldingen"} className="flex gap-2.5 px-4 py-2.5 hover:bg-surface-2/60">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")} aria-label={n.readAt ? undefined : "ongelezen"} />
                    <span className="min-w-0"><span className="block text-[13px]">{n.title}</span>{n.body && <span className="block truncate text-xs text-muted">{n.body}</span>}<span className="text-xs text-subtle">{formatRelative(n.createdAt)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
