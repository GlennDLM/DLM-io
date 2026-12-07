import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/ui/page-header";
import { PlanningNav } from "@/components/layout/planning-nav";
import { db } from "@/lib/db";
import { addDays, dayDate, eventDays, isoDay, weekStart } from "@/lib/hours";
import { todayAmsterdam } from "@/lib/tasks";
import { formatProjectNumber } from "@/lib/projects";
import { can, requireUser } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { eventVisibleWhere, planningPeople } from "@/server/calendar";
import { projectScopeWhere } from "@/server/projects";
import { taskScopeWhere } from "@/server/tasks";
import { AgendaView, type AgendaItem } from "./agenda-view";

export const metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ weergave?: string; datum?: string; agenda?: string }> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const view = sp.weergave === "maand" ? "maand" : "week";
  const which = sp.agenda === "team" || sp.agenda === "bedrijf" ? sp.agenda : "persoonlijk";
  const today = todayAmsterdam();
  const anchor = sp.datum && /^\d{4}-\d{2}-\d{2}$/.test(sp.datum) ? dayDate(sp.datum) : today;
  const monthFirst = dayDate(`${isoDay(anchor).slice(0, 7)}-01`);
  const from = view === "week" ? weekStart(anchor) : weekStart(monthFirst);
  const days = view === "week" ? 7 : (() => { const last = new Date(Date.UTC(monthFirst.getUTCFullYear(), monthFirst.getUTCMonth() + 1, 0)); return Math.ceil(((weekStart(last).getTime() - from.getTime()) / 86_400_000 + 7) / 7) * 7; })();
  const to = addDays(from, days); // exclusief

  const visible = await eventVisibleWhere(me);
  const filter: Prisma.CalendarEventWhereInput = which === "persoonlijk" ? { OR: [{ ownerId: me.id }, { attendees: { some: { userId: me.id } } }, { companyWide: true }] }
    : which === "bedrijf" ? { OR: [{ companyWide: true }, { type: { in: ["LEAVE", "ABSENCE"] } }] } : {};
  const events = await db.calendarEvent.findMany({
    where: { AND: [visible, filter, { startsAt: { lt: to }, endsAt: { gte: from } }] },
    orderBy: [{ allDay: "desc" }, { startsAt: "asc" }], take: 1000,
    include: { owner: { select: { id: true, name: true } }, attendees: { include: { user: { select: { id: true, name: true } } } }, client: { select: { id: true, name: true } }, project: { select: { id: true, name: true } } },
  });
  const people = await planningPeople(me, "planning.bekijken");
  // Deadlines: taken en projecten (persoonlijk: eigen; team/bedrijf: binnen bereik)
  const taskScope = which !== "bedrijf" ? await taskScopeWhere(me, "taken.bekijken") : null;
  const tasks = taskScope ? await db.task.findMany({
    where: { AND: [{ deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] }, dueDate: { gte: from, lt: to } }, taskScope, which === "persoonlijk" ? { assigneeId: me.id } : people === "all" ? {} : { assigneeId: { in: people } }] },
    select: { id: true, number: true, title: true, dueDate: true, assignee: { select: { name: true } } }, take: 500,
  }) : [];
  const projectScope = await projectScopeWhere(me, "projecten.bekijken");
  const projects = projectScope ? await db.project.findMany({
    where: { AND: [{ deletedAt: null, status: { notIn: ["CLOSED", "CANCELLED"] } }, projectScope, which === "persoonlijk" ? { OR: [{ leadId: me.id }, { members: { some: { userId: me.id } } }] } : {},
      { OR: [{ deadline: { gte: from, lt: to } }, { milestones: { some: { dueDate: { gte: from, lt: to }, completedAt: null } } }] }] },
    select: { id: true, number: true, name: true, deadline: true, milestones: { where: { dueDate: { gte: from, lt: to }, completedAt: null }, select: { id: true, title: true, dueDate: true } } },
  }) : [];

  const items: AgendaItem[] = [
    ...events.map((e) => ({
      id: e.id, kind: "event" as const, title: e.type === "ABSENCE" && e.ownerId !== me.id ? `${e.owner.name} afwezig` : e.type === "LEAVE" && e.ownerId !== me.id ? `${e.owner.name}: verlof` : e.title,
      type: e.type, allDay: e.allDay, startsAt: e.startsAt.toISOString(), endsAt: e.endsAt.toISOString(), days: eventDays(e.startsAt, e.endsAt, e.allDay),
      location: e.location, description: e.type === "ABSENCE" && e.ownerId !== me.id ? null : e.description, companyWide: e.companyWide, owner: e.owner,
      attendees: e.attendees.map((a) => a.user), client: e.client, project: e.project, mine: e.ownerId === me.id, href: null,
    })),
    ...tasks.map((t) => ({ id: `t-${t.id}`, kind: "deadline" as const, title: `T-${String(t.number).padStart(4, "0")} ${t.title}`, type: "DEADLINE" as const, allDay: true, startsAt: t.dueDate!.toISOString(), endsAt: t.dueDate!.toISOString(),
      days: [isoDay(t.dueDate!)], location: null, description: t.assignee ? `Taak van ${t.assignee.name}` : null, companyWide: false, owner: null, attendees: [], client: null, project: null, mine: false, href: `/taken/${t.id}` })),
    ...projects.flatMap((p) => [
      ...(p.deadline && p.deadline >= from && p.deadline < to ? [{ id: `p-${p.id}`, kind: "deadline" as const, title: `Deadline ${p.name}`, type: "DEADLINE" as const, allDay: true, startsAt: p.deadline.toISOString(), endsAt: p.deadline.toISOString(),
        days: [isoDay(p.deadline)], location: null, description: formatProjectNumber(p.number), companyWide: false, owner: null, attendees: [], client: null, project: null, mine: false, href: `/projecten/${p.id}` }] : []),
      ...p.milestones.map((m) => ({ id: `m-${m.id}`, kind: "deadline" as const, title: `Mijlpaal: ${m.title}`, type: "DEADLINE" as const, allDay: true, startsAt: m.dueDate!.toISOString(), endsAt: m.dueDate!.toISOString(),
        days: [isoDay(m.dueDate!)], location: null, description: p.name, companyWide: false, owner: null, attendees: [], client: null, project: null, mine: false, href: `/projecten/${p.id}` })),
    ]),
  ];
  const staff = await db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const planScope = scopeFor(me, "planning.bekijken");

  return (
    <>
      <PageHeader title="Planning & uren" breadcrumbs={[{ label: "Planning & uren", href: "/uren" }, { label: "Agenda" }]}
        description="Afspraken, shoots, verlof en deadlines. Koppeling met Google Agenda of Outlook volgt bij koppelingen (fase 18)." />
      <PlanningNav user={me} active="agenda" />
      <AgendaView view={view} which={which} from={isoDay(from)} days={days} anchor={isoDay(anchor)} today={isoDay(today)} items={items}
        canCreate={can(me, "planning.aanmaken")} canCompanyWide={scopeFor(me, "planning.aanmaken") === "alles"} showTeam={!!planScope && planScope !== "eigen" && planScope !== "toegewezen"}
        meId={me.id} staff={staff.map((s) => ({ value: s.id, label: s.name }))} />
    </>
  );
}
