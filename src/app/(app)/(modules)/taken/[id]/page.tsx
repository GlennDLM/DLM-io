import Link from "next/link";
import { Repeat } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { minutesToHours } from "@/lib/organization";
import { TASK_KIND, TASK_PRIORITY, TASK_RECURRENCE, TASK_STATUS, formatTaskNumber, isClosed, isoDay, todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { avatarUrl } from "@/server/team";
import { TASK_ROW_INCLUDE, findTaskFor, taskFormOptions, toTaskRow } from "@/server/tasks";
import { DueLabel, QuickAdd, StatusSelect, TaskRow } from "../task-ui";
import { Checklist, Comments, Dependencies, TaskActions, Watchers } from "./task-detail";
import { formatProjectNumber } from "@/lib/projects";
import { timeFormOptions } from "@/server/hours";
import { formatHM } from "@/lib/hours";
import { LogTimeButton, StartTimerButton } from "../../uren/time-ui";

/** Titel alleen binnen het eigen bereik (geen lek via de paginatitel). */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("taken.bekijken");
  const t = await findTaskFor(me, (await params).id, "taken.bekijken", "page");
  return { title: `${formatTaskNumber(t.number)} ${t.title}` };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 text-[13.5px]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children ?? <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("taken.bekijken");
  const { id } = await params;
  await findTaskFor(me, id, "taken.bekijken", "page");
  const t = await db.task.findUniqueOrThrow({
    where: { id },
    include: {
      assignee: { select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true } },
      createdBy: { select: { id: true, name: true } },
      client: { select: { id: true, name: true } },
      parent: { select: { id: true, number: true, title: true } },
      project: { select: { id: true, number: true, name: true } },
      phase: { select: { id: true, name: true } },
      blockedBy: { include: { dependsOn: { select: { id: true, number: true, title: true, status: true, deletedAt: true } } } },
      blocks: { include: { task: { select: { id: true, number: true, title: true, status: true, deletedAt: true } } } },
      watchers: { include: { user: { select: { id: true, name: true, avatarUpdatedAt: true } } }, orderBy: { createdAt: "asc" } },
      checklist: { orderBy: { sortOrder: "asc" } },
      comments: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true, avatarUpdatedAt: true } } } },
      events: { orderBy: { occurredAt: "desc" }, take: 100 },
    },
  });
  const subtasks = await db.task.findMany({ where: { parentId: id, deletedAt: null }, include: TASK_ROW_INCLUDE, orderBy: [{ createdAt: "asc" }] });
  const canEdit = !!(await findTaskFor(me, id, "taken.bewerken").catch(() => null));
  const canDelete = !!(await findTaskFor(me, id, "taken.verwijderen").catch(() => null));
  const options = await taskFormOptions(me);
  const today = isoDay(todayAmsterdam());
  const closed = isClosed(t.status);
  const canLog = can(me, "uren.aanmaken");
  const [timeOptions, logged] = await Promise.all([
    canLog ? timeFormOptions(me) : null,
    db.timeEntry.aggregate({ where: { taskId: id }, _sum: { minutes: true } }),
  ]);
  const people = await db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <PageHeader title={t.title}
        breadcrumbs={[{ label: "Taken", href: "/taken" }, ...(t.parent ? [{ label: `${formatTaskNumber(t.parent.number)} ${t.parent.title}`, href: `/taken/${t.parent.id}` }] : []), { label: formatTaskNumber(t.number) }]}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular">{formatTaskNumber(t.number)}</span>
            <Badge tone={TASK_STATUS[t.status].tone}>{TASK_STATUS[t.status].label}</Badge>
            {t.priority !== "NORMAL" && <Badge tone={TASK_PRIORITY[t.priority].tone}>{TASK_PRIORITY[t.priority].label}</Badge>}
            <DueLabel due={t.dueDate ? isoDay(t.dueDate) : null} today={today} closed={closed} className="text-[13px]" />
            {t.recurrence !== "NONE" && <span className="inline-flex items-center gap-1"><Repeat className="size-3.5" />{TASK_RECURRENCE[t.recurrence]}</span>}
          </span>
        }
        actions={<div className="flex flex-wrap gap-2">
          {canLog && <StartTimerButton taskId={t.id} />}
          {timeOptions && <LogTimeButton options={timeOptions} defaults={{ taskId: t.id, description: t.title }} />}
          <TaskActions canEdit={canEdit} canDelete={canDelete} options={options} canTake={canEdit && !t.assigneeId}
          values={{ id: t.id, title: t.title, description: t.description, priority: t.priority, kind: t.kind, clientId: t.clientId, assigneeId: t.assigneeId,
            dueDate: t.dueDate ? isoDay(t.dueDate) : null, estimateMinutes: t.estimateMinutes, recurrence: t.recurrence, parentId: t.parentId, status: t.status,
            projectId: t.projectId, phaseId: t.phaseId }}
          parentId={t.parentId} title={t.title} /></div>} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardHeader title="Omschrijving" />
            <div className="px-5 pb-5 text-[13.5px]">{t.description ? <p className="whitespace-pre-line">{t.description}</p> : <p className="text-muted">Geen omschrijving.</p>}</div>
          </Card>
          <Checklist taskId={t.id} canEdit={canEdit} items={t.checklist.map((c) => ({ id: c.id, text: c.text, done: c.done }))} />
          {!t.parentId && (
            <Card>
              <CardHeader title="Subtaken" description={subtasks.length ? `${subtasks.filter((s) => isClosed(s.status)).length} van ${subtasks.length} afgerond` : "Splits het werk op in kleinere taken met een eigen verantwoordelijke en deadline."} />
              {subtasks.length > 0 && <ul className="divide-y divide-border border-y border-border" aria-label="Subtaken">{subtasks.map((s) => <TaskRow key={s.id} t={toTaskRow(s)} today={today} showClient={false} />)}</ul>}
              {canEdit && can(me, "taken.aanmaken") && <div className="p-4"><QuickAdd parentId={t.id} placeholder="Subtaak toevoegen…" label="Nieuwe subtaak" /></div>}
            </Card>
          )}
          <Comments taskId={t.id} meId={me.id} canDeleteAny={!!scopeFor(me, "taken.verwijderen")} people={people.map((p) => ({ id: p.id, name: p.name }))}
            comments={t.comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt.toISOString(), author: c.author ? { id: c.author.id, name: c.author.name, avatar: avatarUrl(c.author) } : null }))} />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Details" />
            <dl className="divide-y divide-border px-5 pb-3">
              <Row label="Status">{canEdit ? <StatusSelect id={t.id} status={t.status} canApprove={options.canApprove} size="md" /> : TASK_STATUS[t.status].label}</Row>
              <Row label="Verantwoordelijke">{t.assignee ? <Link href={`/team/${t.assignee.id}`} className="inline-flex items-center gap-2 hover:text-accent"><Avatar name={t.assignee.name} src={avatarUrl(t.assignee)} size="sm" />{t.assignee.name}</Link> : <span className="text-muted">Niemand</span>}</Row>
              <Row label="Project">{t.project && <Link href={`/projecten/${t.project.id}`} className="text-accent hover:underline">{formatProjectNumber(t.project.number)} {t.project.name}</Link>}</Row>
              {t.phase && <Row label="Fase">{t.phase.name}</Row>}
              <Row label="Klant">{t.client && <Link href={`/klanten/${t.client.id}`} className="text-accent hover:underline">{t.client.name}</Link>}</Row>
              <Row label="Soort werk">{TASK_KIND[t.kind]}</Row>
              <Row label="Prioriteit">{TASK_PRIORITY[t.priority].label}</Row>
              <Row label="Geschatte tijd">{t.estimateMinutes ? `${minutesToHours(t.estimateMinutes)} uur` : null}</Row>
              <Row label="Geregistreerd">{logged._sum.minutes ? <span className={t.estimateMinutes && logged._sum.minutes > t.estimateMinutes ? "font-medium text-danger" : ""}>{formatHM(logged._sum.minutes)} uur{t.estimateMinutes ? ` (${Math.round((logged._sum.minutes / t.estimateMinutes) * 100)}% van de schatting)` : ""}</span> : null}</Row>
              <Row label="Aangemaakt door">{t.createdBy ? `${t.createdBy.name}, ${formatDateTime(t.createdAt)}` : formatDateTime(t.createdAt)}</Row>
              {t.completedAt && <Row label="Afgesloten">{formatDateTime(t.completedAt)}</Row>}
            </dl>
          </Card>
          <Dependencies taskId={t.id} canEdit={canEdit}
            waitsOn={t.blockedBy.filter((d) => !d.dependsOn.deletedAt).map((d) => ({ id: d.dependsOn.id, number: d.dependsOn.number, title: d.dependsOn.title, done: ["DONE", "APPROVED", "CANCELLED"].includes(d.dependsOn.status) }))}
            blocks={t.blocks.filter((d) => !d.task.deletedAt).map((d) => ({ id: d.task.id, number: d.task.number, title: d.task.title, done: ["DONE", "APPROVED", "CANCELLED"].includes(d.task.status) }))}
            subtasks={subtasks.map((x) => ({ id: x.id, number: x.number, title: x.title, done: ["DONE", "APPROVED", "CANCELLED"].includes(x.status) }))} />
          <Watchers taskId={t.id} canEdit={canEdit} people={options.people.filter((p) => p.value !== t.assigneeId)}
            watchers={t.watchers.map((w) => ({ id: w.userId, name: w.user.name, avatar: avatarUrl(w.user) }))} />
          <Card>
            <CardHeader title="Logboek" />
            <ol className="px-5 pb-4" aria-label="Taaklogboek">
              {t.events.map((e) => (
                <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
                  <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border-strong" aria-hidden />
                  <p className="text-[13px]">{e.summary}</p>
                  <p className="text-xs text-muted">{formatDateTime(e.occurredAt)} · {e.actorLabel}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
