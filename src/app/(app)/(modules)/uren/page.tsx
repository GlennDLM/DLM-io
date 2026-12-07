import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { PlanningNav } from "@/components/layout/planning-nav";
import { db } from "@/lib/db";
import { cn } from "@/lib/cn";
import { addDays, dayDate, formatHM, formatHours, isoDay, isoWeek, monthKey, weekStart } from "@/lib/hours";
import { todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { timeFormOptions } from "@/server/hours";
import { LogTimeButton, MinutesBar } from "./time-ui";
import { EntriesByDay } from "./entries";

export const metadata = { title: "Mijn uren" };

const dayLabel = (d: Date) => new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d);

export default async function MyHoursPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requirePagePermission("uren.bekijken");
  const sp = await searchParams;
  const today = todayAmsterdam();
  const start = weekStart(sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? dayDate(sp.week) : today);
  const end = addDays(start, 6);
  const monthStart = dayDate(`${monthKey(start)}-01`);
  const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0));
  const [entries, month, profile, attention, options] = await Promise.all([
    db.timeEntry.findMany({
      where: { userId: me.id, date: { gte: start, lte: end } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      include: { client: { select: { id: true, name: true } }, project: { select: { id: true, name: true } }, task: { select: { id: true, title: true, number: true } } },
    }),
    db.timeEntry.aggregate({ where: { userId: me.id, date: { gte: monthStart, lte: monthEnd } }, _sum: { minutes: true } }),
    db.user.findUniqueOrThrow({ where: { id: me.id }, select: { weeklyMinutes: true } }),
    db.timeEntry.groupBy({ by: ["status"], where: { userId: me.id, status: { in: ["PENDING", "REJECTED"] } }, _count: true }),
    can(me, "uren.aanmaken") ? timeFormOptions(me) : null,
  ]);
  const weekTotal = entries.reduce((s, e) => s + e.minutes, 0);
  const billable = entries.filter((e) => e.billable).reduce((s, e) => s + e.minutes, 0);
  const pending = attention.find((a) => a.status === "PENDING")?._count ?? 0;
  const rejected = attention.find((a) => a.status === "REJECTED")?._count ?? 0;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => ({
    date: isoDay(d), label: dayLabel(d), isToday: isoDay(d) === isoDay(today),
    entries: entries.filter((e) => isoDay(e.date) === isoDay(d)).map((e) => ({
      id: e.id, date: isoDay(e.date), minutes: e.minutes, description: e.description, clientId: e.clientId, projectId: e.projectId, taskId: e.taskId,
      workType: e.workType, billable: e.billable, kind: e.kind, status: e.status, reviewNote: e.reviewNote, viaTimer: e.viaTimer,
      client: e.client, project: e.project, task: e.task ? { id: e.task.id, label: `T-${String(e.task.number).padStart(4, "0")} ${e.task.title}` } : null,
    })),
  }));
  const weekParam = (d: Date) => `/uren?week=${isoDay(d)}`;

  return (
    <>
      <PageHeader title="Planning & uren" breadcrumbs={[{ label: "Planning & uren" }, { label: "Mijn uren" }]}
        description="Je uren per dag, week en maand. Start een timer bovenin of boek uren handmatig."
        actions={<div className="flex gap-2">
          {can(me, "losse_uren.aanmaken") && <Link href="/losse-uren?nieuw=1" className={buttonClasses("secondary", "sm")}>Losse uren registreren</Link>}
          {options && <LogTimeButton options={options} variant="primary" />}
        </div>} />
      <PlanningNav user={me} active="uren" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={weekParam(addDays(start, -7))} className={buttonClasses("ghost", "sm")} aria-label="Vorige week"><ChevronLeft className="size-4" /></Link>
          <h2 className="px-1 text-[15px] font-semibold">Week {isoWeek(start)} <span className="font-normal text-muted">· {new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(start)} – {new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(end)}</span></h2>
          <Link href={weekParam(addDays(start, 7))} className={buttonClasses("ghost", "sm")} aria-label="Volgende week"><ChevronRight className="size-4" /></Link>
          {isoDay(start) !== isoDay(weekStart(today)) && <Link href="/uren" className="ml-1 text-[13px] text-accent hover:underline">Deze week</Link>}
        </div>
      </div>

      <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="px-4 py-3">
          <dt className="text-xs text-muted">Deze week</dt>
          <dd className="text-2xl font-semibold tabular">{formatHM(weekTotal)}{profile.weeklyMinutes ? <span className="text-sm font-normal text-muted"> / {formatHours(profile.weeklyMinutes)} u</span> : null}</dd>
          {profile.weeklyMinutes ? <MinutesBar value={weekTotal} max={profile.weeklyMinutes} className="mt-2" /> : null}
        </Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Declarabel (week)</dt><dd className="text-2xl font-semibold tabular">{formatHM(billable)}</dd></Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">{new Intl.DateTimeFormat("nl-NL", { month: "long", timeZone: "UTC" }).format(start)}</dt><dd className="text-2xl font-semibold tabular">{formatHM(month._sum.minutes ?? 0)}</dd></Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Ter goedkeuring / afgekeurd</dt><dd className="text-2xl font-semibold tabular">{pending} <span className={cn("text-base", rejected ? "text-danger" : "text-muted")}>/ {rejected}</span></dd></Card>
      </dl>

      <EntriesByDay days={days} options={options} />
    </>
  );
}
