import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { PlanningNav } from "@/components/layout/planning-nav";
import { db } from "@/lib/db";
import { cn } from "@/lib/cn";
import { ABSENCE_TYPES, addDays, capacity, dayDate, eventDays, formatHM, isoDay, isoWeek, weekStart } from "@/lib/hours";
import { todayAmsterdam } from "@/lib/tasks";
import { requirePagePermission } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { planningPeople } from "@/server/calendar";
import { avatarUrl } from "@/server/team";

export const metadata = { title: "Teamplanning" };

/**
 * Capaciteit per medewerker en vakgebied (masterplan §14): contracturen over werkdagen,
 * minus verlof/afwezigheid, tegenover geplande uren (schattingen van open taken met deadline
 * in de week + afspraken) en geregistreerde uren.
 */
export default async function TeamPlanningPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await requirePagePermission("planning.bekijken");
  const scope = scopeFor(me, "planning.bekijken");
  if (!scope || scope === "eigen" || scope === "toegewezen") notFound();
  const sp = await searchParams;
  const today = todayAmsterdam();
  const from = weekStart(sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? dayDate(sp.week) : today);
  const to = addDays(from, 7);
  const people = await planningPeople(me, "planning.bekijken");
  const users = await db.user.findMany({
    where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] }, ...(people === "all" ? {} : { id: { in: people } }) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true, weeklyMinutes: true, workDays: true, disciplines: { include: { discipline: true } } },
  });
  const ids = users.map((u) => u.id);
  const [absences, tasks, appointments, registered] = await Promise.all([
    db.calendarEvent.findMany({ where: { ownerId: { in: ids }, type: { in: ABSENCE_TYPES }, startsAt: { lt: to }, endsAt: { gte: from } }, select: { ownerId: true, startsAt: true, endsAt: true, allDay: true, type: true } }),
    db.task.findMany({ where: { assigneeId: { in: ids }, deletedAt: null, status: { notIn: ["DONE", "APPROVED", "CANCELLED"] }, dueDate: { gte: from, lt: to } }, select: { assigneeId: true, estimateMinutes: true } }),
    db.calendarEvent.findMany({ where: { allDay: false, type: { notIn: ABSENCE_TYPES }, startsAt: { gte: from, lt: to }, OR: [{ ownerId: { in: ids } }, { attendees: { some: { userId: { in: ids } } } }] }, select: { ownerId: true, startsAt: true, endsAt: true, attendees: { select: { userId: true } } } }),
    db.timeEntry.groupBy({ by: ["userId"], where: { userId: { in: ids }, date: { gte: from, lt: to } }, _sum: { minutes: true } }),
  ]);
  const rows = users.map((u) => {
    const absent = new Set(absences.filter((a) => a.ownerId === u.id).flatMap((a) => eventDays(a.startsAt, a.endsAt, a.allDay)));
    const mine = tasks.filter((t) => t.assigneeId === u.id);
    const appt = appointments.filter((a) => a.ownerId === u.id || a.attendees.some((x) => x.userId === u.id)).reduce((s, a) => s + Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60_000), 0);
    const planned = mine.reduce((s, t) => s + (t.estimateMinutes ?? 0), 0) + appt;
    const cap = capacity({ weeklyMinutes: u.weeklyMinutes, workDays: u.workDays, from, days: 7, absentDays: absent, plannedMinutes: planned });
    // Zonder contracturen is de beschikbaarheid onbekend: dan geen belasting of "overbezet" tonen.
    return {
      user: u, cap, known: !!u.weeklyMinutes, tasks: mine.length, unestimated: mine.filter((t) => !t.estimateMinutes).length, appointments: appt,
      registered: registered.find((r) => r.userId === u.id)?._sum.minutes ?? 0,
    };
  });
  // Per vakgebied (een medewerker met meerdere vakgebieden telt in elk mee)
  const byDiscipline = new Map<string, { name: string; domain: string | null; available: number; planned: number; people: number }>();
  for (const r of rows) for (const d of r.user.disciplines) {
    const cur = byDiscipline.get(d.disciplineId) ?? { name: d.discipline.name, domain: d.discipline.domain, available: 0, planned: 0, people: 0 };
    cur.available += r.cap.available; cur.planned += r.cap.planned; cur.people++;
    byDiscipline.set(d.disciplineId, cur);
  }
  const disciplines = [...byDiscipline.values()].sort((a, b) => a.name.localeCompare(b.name, "nl"));
  const total = rows.reduce((s, r) => ({ available: s.available + r.cap.available, planned: s.planned + r.cap.planned, registered: s.registered + r.registered }), { available: 0, planned: 0, registered: 0 });
  const href = (d: Date) => `/teamplanning?week=${isoDay(d)}`;
  const bar = (load: number) => (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2"><div className={cn("h-full", load > 100 ? "bg-danger" : load >= 85 ? "bg-warning" : "bg-success")} style={{ width: `${Math.min(100, load)}%` }} /></div>
  );

  return (
    <>
      <PageHeader title="Planning & uren" breadcrumbs={[{ label: "Planning & uren", href: "/uren" }, { label: "Teamplanning" }]}
        description="Wie heeft er nog ruimte? Beschikbaar = contracturen min verlof/afwezigheid; gepland = geschatte uren van open taken met deadline deze week plus afspraken." />
      <PlanningNav user={me} active="teamplanning" />
      <div className="mb-4 flex flex-wrap items-center gap-1">
        <Link href={href(addDays(from, -7))} className={buttonClasses("ghost", "sm")} aria-label="Vorige week"><ChevronLeft className="size-4" /></Link>
        <h2 className="px-1 text-[15px] font-semibold">Week {isoWeek(from)} <span className="font-normal text-muted">· {new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(from)} – {new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(addDays(from, 6))}</span></h2>
        <Link href={href(addDays(from, 7))} className={buttonClasses("ghost", "sm")} aria-label="Volgende week"><ChevronRight className="size-4" /></Link>
        {isoDay(from) !== isoDay(weekStart(today)) && <Link href="/teamplanning" className="ml-1 text-[13px] text-accent hover:underline">Deze week</Link>}
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Beschikbaar</dt><dd className="text-2xl font-semibold tabular">{formatHM(total.available)}</dd></Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Gepland</dt><dd className="text-2xl font-semibold tabular">{formatHM(total.planned)}</dd></Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Geregistreerd</dt><dd className="text-2xl font-semibold tabular">{formatHM(total.registered)}</dd></Card>
        <Card className="px-4 py-3"><dt className="text-xs text-muted">Overbezet</dt><dd className={cn("text-2xl font-semibold tabular", rows.some((r) => r.known && r.cap.state === "over") && "text-danger")}>{rows.filter((r) => r.known && r.cap.state === "over").length}</dd></Card>
      </dl>
      <Card className="mb-5">
        <CardHeader title="Per medewerker" />
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-[46rem] text-[13px]">
            <caption className="sr-only">Capaciteit per medewerker</caption>
            <thead><tr className="border-b border-border text-left text-[12px] text-muted">
              <th className="px-4 py-2 font-medium">Medewerker</th><th className="px-3 py-2 text-right font-medium">Beschikbaar</th><th className="px-3 py-2 text-right font-medium">Gepland</th>
              <th className="px-3 py-2 text-right font-medium">Ruimte</th><th className="w-40 px-3 py-2 font-medium">Belasting</th><th className="px-3 py-2 text-right font-medium">Geregistreerd</th><th className="px-4 py-2 font-medium">Opmerking</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5"><span className="flex items-center gap-2"><Avatar name={r.user.name} src={avatarUrl(r.user)} size="sm" /><span><span className="block font-medium">{r.user.name}</span><span className="block text-xs text-muted">{r.user.jobTitle ?? ""}</span></span></span></td>
                  <td className="tabular px-3 py-2.5 text-right">{r.known ? formatHM(r.cap.available) : <span className="text-subtle">–</span>}</td>
                  <td className="tabular px-3 py-2.5 text-right">{formatHM(r.cap.planned)}</td>
                  <td className={cn("tabular px-3 py-2.5 text-right font-medium", !r.known ? "text-subtle" : r.cap.free < 0 ? "text-danger" : "text-success")}>{!r.known ? "–" : r.cap.free < 0 ? `−${formatHM(-r.cap.free)}` : formatHM(r.cap.free)}</td>
                  <td className="px-3 py-2.5">{r.known ? <div className="flex items-center gap-2">{bar(r.cap.load)}<span className="tabular w-10 text-right text-xs">{`${r.cap.load}%`}</span></div> : <span className="text-xs text-subtle">onbekend</span>}</td>
                  <td className="tabular px-3 py-2.5 text-right text-muted">{formatHM(r.registered)}</td>
                  <td className="px-4 py-2.5 text-xs">
                    <span className="flex flex-wrap gap-1">
                      {r.cap.absentDays > 0 && <Badge tone="warning">{r.cap.absentDays} {r.cap.absentDays === 1 ? "dag" : "dagen"} afwezig</Badge>}
                      {r.known && r.cap.state === "over" && <Badge tone="danger">Overbezet</Badge>}
                      {!r.known && <Link href={`/team/${r.user.id}`} className="text-accent hover:underline">contracturen invullen</Link>}
                      {r.unestimated > 0 && <Badge>{r.unestimated} {r.unestimated === 1 ? "taak" : "taken"} zonder schatting</Badge>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {disciplines.length > 0 && (
        <Card>
          <CardHeader title="Per vakgebied" description="Beschikbaarheid per vakgebied; een medewerker met meerdere vakgebieden telt in elk vakgebied mee." />
          <ul className="grid gap-x-6 gap-y-3 border-t border-border p-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Capaciteit per vakgebied">
            {disciplines.map((d) => {
              const load = d.available ? Math.round((d.planned / d.available) * 100) : 0;
              return (
                <li key={d.name}>
                  <p className="mb-1 flex justify-between text-[13px]"><Badge tone={(d.domain as "social" | "web" | "content" | null) ?? "neutral"}>{d.name}</Badge><span className="tabular text-muted">{formatHM(d.planned)} / {formatHM(d.available)} · {d.people} p.</span></p>
                  {bar(load)}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
