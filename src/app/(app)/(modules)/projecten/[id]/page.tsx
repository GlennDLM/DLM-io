import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { db } from "@/lib/db";
import { formatCents, formatDateTime } from "@/lib/format";
import { minutesToHours } from "@/lib/organization";
import { PROJECT_CLOSED, PROJECT_STATUS, deadlineState, formatProjectNumber, projectProgress, waitOverview } from "@/lib/projects";
import { WaitOverview } from "./wait-overview";
import { timeFormOptions } from "@/server/hours";
import { formatHM } from "@/lib/hours";
import { LogTimeButton, StartTimerButton } from "../../uren/time-ui";
import { TASK_PRIORITY, describeDue, isoDay, todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { avatarUrl } from "@/server/team";
import { canAssignProjects, canSeeBudget, findProjectFor, projectFormOptions } from "@/server/projects";
import { TASK_ROW_INCLUDE, TASK_ORDER, taskFormOptions, taskScopeWhere, toTaskRow } from "@/server/tasks";
import { ProgressBar } from "../project-ui";
import { projectBlockers } from "@/server/onboarding";
import { ITEM_STATUS } from "@/lib/onboarding";
import { DeliverablesPanel, MilestonesPanel, PhasesPanel, ProjectActions, ProjectTasks, ProjectTeam } from "./project-card";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("projecten.bekijken");
  const p = await findProjectFor(me, (await params).id, "projecten.bekijken", "page");
  return { title: `${formatProjectNumber(p.number)} ${p.name}` };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 text-[13.5px]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children ?? <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("projecten.bekijken");
  const { id } = await params;
  await findProjectFor(me, id, "projecten.bekijken", "page");
  const p = await db.project.findUniqueOrThrow({
    where: { id },
    include: {
      client: { select: { id: true, name: true } },
      lead: { select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true } },
      template: { select: { name: true } },
      phases: { orderBy: { sortOrder: "asc" } },
      milestones: { orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] },
      deliverables: { orderBy: [{ createdAt: "asc" }] },
      members: { include: { user: { select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true } }, disciplines: { include: { discipline: true }, orderBy: { discipline: { sortOrder: "asc" } } } }, orderBy: { createdAt: "asc" } },
      events: { orderBy: { occurredAt: "desc" }, take: 200 },
    },
  });
  // Alle (hoofd)taken van het project voor voortgang en uren; zichtbare taken voor de lijst.
  const allTasks = await db.task.findMany({ where: { projectId: id, deletedAt: null, parentId: null }, select: { status: true, estimateMinutes: true } });
  const taskScope = await taskScopeWhere(me, "taken.bekijken");
  const tasks = taskScope ? (await db.task.findMany({ where: { AND: [{ projectId: id, deletedAt: null, parentId: null }, taskScope] }, include: TASK_ROW_INCLUDE, orderBy: TASK_ORDER })).map(toTaskRow) : [];

  // Wie wacht op wie: alle zichtbare taken én subtaken van het project, plus taken buiten het project waarop gewacht wordt.
  const waitTasksRaw = taskScope ? await db.task.findMany({
    where: { AND: [{ projectId: id, deletedAt: null }, taskScope] },
    select: { id: true, number: true, title: true, status: true, parentId: true, parent: { select: { title: true } }, projectId: true, assignee: { select: { id: true, name: true, avatarUpdatedAt: true } } },
  }) : [];
  const waitIds = waitTasksRaw.map((t) => t.id);
  const waitEdges = waitIds.length ? await db.taskDependency.findMany({ where: { OR: [{ taskId: { in: waitIds } }, { dependsOnId: { in: waitIds } }] }, select: { taskId: true, dependsOnId: true } }) : [];
  const outsideIds = [...new Set(waitEdges.flatMap((e) => [e.taskId, e.dependsOnId]).filter((x) => !waitIds.includes(x)))];
  const outside = outsideIds.length && taskScope ? await db.task.findMany({
    where: { AND: [{ id: { in: outsideIds }, deletedAt: null }, taskScope] },
    select: { id: true, number: true, title: true, status: true, parentId: true, parent: { select: { title: true } }, projectId: true, assignee: { select: { id: true, name: true, avatarUpdatedAt: true } } },
  }) : [];
  const waitTasks = [...waitTasksRaw, ...outside].map((t) => ({
    id: t.id, number: t.number, title: t.title, status: t.status, parentId: t.parentId, parentTitle: t.parent?.title ?? null, outside: t.projectId !== id,
    assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.name, avatar: avatarUrl(t.assignee) } : null,
  }));
  const wait = waitOverview(waitTasks, waitEdges);
  const avatarOf = (name: string) => waitTasks.find((t) => t.assignee?.name === name)?.assignee?.avatar ?? null;

  const canEdit = !!(await findProjectFor(me, id, "projecten.bewerken").catch(() => null));
  const canDelete = !!(await findProjectFor(me, id, "projecten.verwijderen").catch(() => null));
  const canAssign = canAssignProjects(me) && !!(await findProjectFor(me, id, "projecten.toewijzen").catch(() => null));
  const showBudget = canSeeBudget(me);
  const [options, taskOptions, disciplines, staff] = await Promise.all([
    canEdit ? projectFormOptions(me) : null,
    taskScope && can(me, "taken.aanmaken") ? taskFormOptions(me) : null,
    canAssign ? db.discipline.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }) : [],
    canAssign ? db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
  ]);

  const canLog = can(me, "uren.aanmaken");
  const [timeOptions, logged, loggedBillable] = await Promise.all([
    canLog ? timeFormOptions(me) : null,
    db.timeEntry.aggregate({ where: { projectId: id }, _sum: { minutes: true } }),
    db.timeEntry.aggregate({ where: { projectId: id, billable: true }, _sum: { minutes: true } }),
  ]);
  const loggedMin = logged._sum.minutes ?? 0;
  const today = todayAmsterdam();
  const progress = projectProgress(allTasks, p.phases);
  const closed = PROJECT_CLOSED.includes(p.status);
  const state = deadlineState(p.deadline, today, progress, closed);
  const estimated = allTasks.reduce((s, t) => s + (t.estimateMinutes ?? 0), 0);
  const openTasks = allTasks.filter((t) => !["DONE", "APPROVED", "CANCELLED"].includes(t.status)).length;
  const phaseRows = p.phases.map((ph) => ({ id: ph.id, name: ph.name, status: ph.status, dueDate: ph.dueDate ? isoDay(ph.dueDate) : null, open: 0, total: 0 }));
  for (const t of tasks) { const r = phaseRows.find((x) => x.id === t.phase?.id); if (r) { r.total++; if (!["DONE", "APPROVED", "CANCELLED"].includes(t.status)) r.open++; } }
  const disciplineChips = [...new Map(p.members.flatMap((m) => m.disciplines.map((d) => [d.disciplineId, d.discipline] as const))).values()];

  const overview = (
    <div className="grid gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        <Card>
          <CardHeader title="Briefing" />
          <div className="px-5 pb-5 text-[13.5px]">{p.briefing ? <p className="whitespace-pre-line">{p.briefing}</p> : <p className="text-muted">Nog geen briefing.</p>}</div>
        </Card>
        <PhasesPanel projectId={p.id} canEdit={canEdit} phases={phaseRows} />
        <MilestonesPanel projectId={p.id} canEdit={canEdit} phases={p.phases.map((x) => ({ value: x.id, label: x.name }))}
          milestones={p.milestones.map((m) => ({ id: m.id, title: m.title, dueDate: m.dueDate ? isoDay(m.dueDate) : null, done: !!m.completedAt, phaseId: m.phaseId }))} today={isoDay(today)} />
      </div>
      <div className="space-y-5">
        <Card>
          <CardHeader title="Voortgang" />
          <div className="space-y-4 px-5 pb-5">
            <div>
              <div className="mb-1 flex justify-between text-[13px]"><span className="text-muted">{allTasks.length ? `${allTasks.length - openTasks} van ${allTasks.length} taken af` : "Op basis van fases"}</span><span className="font-semibold tabular">{progress}%</span></div>
              <ProgressBar value={progress} label="Projectvoortgang" tone={state === "late" ? "danger" : progress === 100 ? "success" : "accent"} />
            </div>
            <dl className="divide-y divide-border">
              <Row label="Deadline">{p.deadline && <span className={state === "late" ? "font-medium text-danger" : state === "soon" ? "font-medium text-warning" : ""}>{describeDue(p.deadline, today)}</span>}</Row>
              <Row label="Urenbudget">{p.hoursBudgetMinutes ? `${minutesToHours(p.hoursBudgetMinutes)} uur` : null}</Row>
              <Row label="Ingeschat in taken">{estimated ? <span className={p.hoursBudgetMinutes && estimated > p.hoursBudgetMinutes ? "font-medium text-danger" : ""}>{minutesToHours(estimated)} uur{p.hoursBudgetMinutes ? ` (${Math.round((estimated / p.hoursBudgetMinutes) * 100)}%)` : ""}</span> : null}</Row>
              <Row label="Geregistreerd">{loggedMin ? <span className={p.hoursBudgetMinutes && loggedMin > p.hoursBudgetMinutes ? "font-medium text-danger" : ""}>{formatHM(loggedMin)} uur{p.hoursBudgetMinutes ? ` (${Math.round((loggedMin / p.hoursBudgetMinutes) * 100)}% van budget)` : ""}{loggedBillable._sum.minutes !== loggedMin ? <span className="block text-xs text-muted">waarvan declarabel {formatHM(loggedBillable._sum.minutes ?? 0)}</span> : null}</span> : null}</Row>
              {showBudget && <Row label="Projectbudget">{p.budgetCents != null ? formatCents(p.budgetCents) : null}</Row>}
            </dl>
          </div>
        </Card>
        <ProjectTeam projectId={p.id} canAssign={canAssign}
          lead={p.lead ? { id: p.lead.id, name: p.lead.name, jobTitle: p.lead.jobTitle, avatar: avatarUrl(p.lead) } : null}
          members={p.members.map((m) => ({ userId: m.userId, name: m.user.name, avatar: avatarUrl(m.user), role: m.role, disciplines: m.disciplines.map((d) => ({ id: d.disciplineId, name: d.discipline.name, domain: d.discipline.domain as "social" | "web" | "content" | null })) }))}
          staff={staff.map((s) => ({ value: s.id, label: s.name }))} disciplines={disciplines.map((d) => ({ id: d.id, name: d.name, domain: d.domain as "social" | "web" | "content" | null }))} />
        <Card>
          <CardHeader title="Gegevens" />
          <dl className="divide-y divide-border px-5 pb-3">
            <Row label="Klant">{p.client && <Link href={`/klanten/${p.client.id}`} className="text-accent hover:underline">{p.client.name}</Link>}</Row>
            <Row label="Projecttype">{p.projectType}</Row>
            <Row label="Template">{p.template?.name}</Row>
            <Row label="Prioriteit">{TASK_PRIORITY[p.priority].label}</Row>
            <Row label="Startdatum">{p.startDate ? new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(p.startDate) : null}</Row>
            {p.internalNotes && <Row label="Intern"><span className="whitespace-pre-line">{p.internalNotes}</span></Row>}
          </dl>
        </Card>
      </div>
    </div>
  );

  // Ontbrekende klantinformatie uit de onboarding die dit project blokkeert
  const blockers = await projectBlockers(p.id);
  const canOnboarding = can(me, "onboarding.bekijken");

  return (
    <>
      <PageHeader title={p.name} breadcrumbs={[{ label: "Projecten", href: "/projecten" }, { label: formatProjectNumber(p.number) }]}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular">{formatProjectNumber(p.number)}</span>
            <Badge tone={PROJECT_STATUS[p.status].tone}>{PROJECT_STATUS[p.status].label}</Badge>
            {p.client ? <Link href={`/klanten/${p.client.id}`} className="hover:text-accent">{p.client.name}</Link> : <span>Intern</span>}
            {p.lead && <span>Projectleider: {p.lead.name}</span>}
            {disciplineChips.map((d) => <Badge key={d.id} tone={(d.domain as "social" | "web" | "content" | null) ?? "neutral"}>{d.name}</Badge>)}
          </span>
        }
        actions={<div className="flex flex-wrap gap-2">
          {canLog && <StartTimerButton projectId={p.id} />}
          {timeOptions && <LogTimeButton options={timeOptions} defaults={{ projectId: p.id }} />}
          {(canEdit || canDelete) && options ? <ProjectActions options={options} canEdit={canEdit} canDelete={canDelete} showBudget={showBudget}
          values={{ id: p.id, name: p.name, clientId: p.clientId, projectType: p.projectType, leadId: p.leadId, status: p.status, priority: p.priority, briefing: p.briefing,
            startDate: p.startDate ? isoDay(p.startDate) : null, deadline: p.deadline ? isoDay(p.deadline) : null, budgetCents: showBudget ? p.budgetCents : null,
            hoursBudgetMinutes: p.hoursBudgetMinutes, internalNotes: p.internalNotes }} /> : null}
        </div>} />
      {blockers.map((b) => (
        <div key={b.id} role="status" className="mb-4 rounded-md border border-danger/40 bg-danger/5 px-4 py-2.5 text-[13.5px]">
          <strong>Wacht op klantinformatie:</strong> {b.items.map((i) => `${i.title} (${ITEM_STATUS[i.status].label.toLowerCase()})`).join(", ")}.{" "}
          {canOnboarding ? <Link href={`/klanten/onboarding/${b.id}`} className="font-medium text-accent hover:underline">Naar de onboarding</Link> : <span className="text-muted">Zie de onboarding: {b.title}.</span>}
        </div>
      ))}
      <Tabs className="[&>[role=tablist]]:mb-5" items={[
        { key: "overzicht", label: "Overzicht", content: overview },
        { key: "taken", label: "Taken", count: tasks.filter((t) => !["DONE", "APPROVED", "CANCELLED"].includes(t.status)).length,
          content: <ProjectTasks projectId={p.id} clientId={p.clientId} tasks={tasks} phases={p.phases.map((x) => ({ id: x.id, name: x.name, status: x.status }))} today={isoDay(today)} options={taskOptions} /> },
        { key: "afhankelijkheden", label: "Afhankelijkheden", count: wait.blockedCount,
          content: <WaitOverview rows={wait.rows} blockedCount={wait.blockedCount} tasks={waitTasks} canEdit={!!taskScope && can(me, "taken.bewerken")}
            bottlenecks={wait.bottlenecks}
            people={wait.people.map((p) => ({ name: p.name, avatar: avatarOf(p.name), waitsOn: p.waitsOn.map((w) => ({ name: w.name, avatar: avatarOf(w.name), rows: w.rows })) }))} /> },
        { key: "opleveringen", label: "Opleveringen", count: p.deliverables.length,
          content: <DeliverablesPanel projectId={p.id} canEdit={canEdit} phases={p.phases.map((x) => ({ value: x.id, label: x.name }))}
            deliverables={p.deliverables.map((d) => ({ id: d.id, title: d.title, description: d.description, url: d.url, status: d.status, dueDate: d.dueDate ? isoDay(d.dueDate) : null, revisionCount: d.revisionCount, feedback: d.feedback, phaseId: d.phaseId, approvedAt: d.approvedAt?.toISOString() ?? null }))} /> },
        { key: "logboek", label: "Logboek", content: (
          <Card><CardHeader title="Projectlogboek" />
            <ol className="px-5 pb-4" aria-label="Projectlogboek">
              {p.events.map((e) => (
                <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
                  <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border-strong" aria-hidden />
                  <p className="text-[13.5px]">{e.summary}</p>
                  <p className="text-xs text-muted">{formatDateTime(e.occurredAt)} · {e.actorLabel}</p>
                </li>
              ))}
            </ol>
          </Card>
        ) },
      ]} />
    </>
  );
}
