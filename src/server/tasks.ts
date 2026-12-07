import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { Permission } from "@/lib/permissions";
import { hoursToMinutes, minutesToHours } from "@/lib/organization";
import {
  TASK_KIND_KEYS, TASK_PRIORITY, TASK_PRIORITY_KEYS, TASK_RECURRENCE_KEYS, TASK_STATUS, TASK_STATUS_KEYS, findMentions, formatTaskNumber,
  isClosed, nextDueDate, todayAmsterdam, type TaskKindKey, type TaskPriorityKey, type TaskRecurrenceKey, type TaskStatusKey,
} from "@/lib/tasks";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";
import { projectScopeWhere } from "@/server/projects";
import { createsCycle, formatProjectNumber } from "@/lib/projects";

type Tx = Prisma.TransactionClient;
type Actor = { id: string; name: string };

// ───────────────────────── Rechten per bereik ─────────────────────────

/**
 * Welke taken vallen binnen het bereik van een recht?
 *  alles      → alle taken
 *  vakgebied  → toegewezen + taken van collega's met een gedeeld vakgebied
 *  team       → toegewezen + taken van afdelingsgenoten
 *  toegewezen → verantwoordelijke, aanmaker of betrokkene (of van de bovenliggende taak),
 *               of projectleider/teamlid van het project waar de taak bij hoort
 *  eigen      → verantwoordelijke of aanmaker
 */
export async function taskScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.TaskWhereInput | null> {
  const scope = scopeFor(u, p);
  if (!scope) return null;
  if (scope === "alles") return {};
  if (scope === "eigen") return { OR: [{ assigneeId: u.id }, { createdById: u.id }] };
  const mine: Prisma.TaskWhereInput[] = [{ assigneeId: u.id }, { createdById: u.id }, { watchers: { some: { userId: u.id } } }];
  const assigned: Prisma.TaskWhereInput[] = [...mine, { parent: { OR: mine } }, { project: { deletedAt: null, OR: [{ leadId: u.id }, { members: { some: { userId: u.id } } }] } }];
  if (scope === "toegewezen") return { OR: assigned };
  const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true, disciplines: { select: { disciplineId: true } } } });
  if (scope === "team" && me?.departmentId) return { OR: [...assigned, { assignee: { departmentId: me.departmentId } }] };
  const ids = me?.disciplines.map((d) => d.disciplineId) ?? [];
  if (scope === "vakgebied" && ids.length) return { OR: [...assigned, { assignee: { disciplines: { some: { disciplineId: { in: ids } } } } }] };
  return { OR: assigned };
}

export async function findTaskFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await taskScopeWhere(u, p);
  const t = where ? await db.task.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!t) {
    if (mode === "page") notFound();
    throw new ForbiddenError();
  }
  return t;
}

export const canAssignTasks = (u: CurrentUser) => !!scopeFor(u, "taken.toewijzen");
export const canApproveTasks = (u: CurrentUser) => !!scopeFor(u, "taken.goedkeuren");

// ───────────────────────── Logboek ─────────────────────────

async function logTask(tx: Tx, taskId: string, actor: Actor | null, type: string, summary: string) {
  await tx.taskEvent.create({ data: { taskId, type, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).transform((v) => v || null);
export const taskSchema = z.object({
  title: z.string().trim().min(1, "Geef de taak een titel").max(200, "Maximaal 200 tekens"),
  description: optText(10000),
  priority: z.enum(TASK_PRIORITY_KEYS as [TaskPriorityKey, ...TaskPriorityKey[]]).default("NORMAL"),
  kind: z.enum(TASK_KIND_KEYS as [TaskKindKey, ...TaskKindKey[]]).default("INTERNAL"),
  status: z.enum(TASK_STATUS_KEYS as [TaskStatusKey, ...TaskStatusKey[]]).optional(),
  clientId: z.string().trim().transform((v) => v || null),
  assigneeId: z.string().trim().transform((v) => v || null),
  parentId: z.string().trim().transform((v) => v || null).optional(),
  projectId: z.string().trim().transform((v) => v || null).optional(),
  phaseId: z.string().trim().transform((v) => v || null).optional(),
  dueDate: z.string().trim().transform((v) => (v ? new Date(v + "T00:00:00Z") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum"),
  estimate: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const m = hoursToMinutes(v);
    if (m === null || m <= 0 || m > 1000 * 60) { ctx.addIssue({ code: "custom", message: "Vul een aantal uren in, bijv. 1,5" }); return z.NEVER; }
    return m;
  }),
  recurrence: z.enum(TASK_RECURRENCE_KEYS as [TaskRecurrenceKey, ...TaskRecurrenceKey[]]).default("NONE"),
});
export type TaskInput = z.infer<typeof taskSchema>;

export class FieldError extends Error { constructor(public field: string, message: string) { super(message); } }

async function assertClientVisible(u: CurrentUser, clientId: string | null) {
  if (!clientId) return null;
  const where = await clientScopeWhere(u, "klanten.bekijken");
  const c = where ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, where] }, select: { id: true, name: true } }) : null;
  if (!c) throw new FieldError("clientId", "Deze klant bestaat niet of valt buiten je bereik");
  return c;
}

async function assertAssignable(u: CurrentUser, assigneeId: string | null, current: string | null) {
  if (assigneeId === (current ?? null)) return;
  // Zelf een taak oppakken mag altijd; iemand anders (of niemand) toewijzen vereist het recht.
  if (assigneeId !== u.id && !canAssignTasks(u)) throw new FieldError("assigneeId", "Je mag alleen jezelf als verantwoordelijke kiezen");
  if (assigneeId && !(await db.user.findFirst({ where: { id: assigneeId, status: { in: ["ACTIVE", "INVITED", "PREPARED"] } } }))) {
    throw new FieldError("assigneeId", "Deze medewerker bestaat niet (meer)");
  }
}

/** Project (binnen bereik) en fase (van dat project) controleren. */
async function assertProject(u: CurrentUser, projectId: string | null | undefined, phaseId: string | null | undefined) {
  if (!projectId) return { project: null, phaseId: null };
  const where = await projectScopeWhere(u, "projecten.bekijken");
  const project = where ? await db.project.findFirst({ where: { AND: [{ id: projectId, deletedAt: null }, where] }, select: { id: true, name: true, number: true, clientId: true } }) : null;
  if (!project) throw new FieldError("projectId", "Dit project bestaat niet of valt buiten je bereik");
  if (phaseId && !(await db.projectPhase.findFirst({ where: { id: phaseId, projectId } }))) throw new FieldError("phaseId", "Deze fase hoort niet bij het project");
  return { project, phaseId: phaseId ?? null };
}

/** Taken waar deze taak nog op wacht (open afhankelijkheden). */
/** Waar deze taak nog op wacht: open afhankelijkheden én eigen open subtaken (zelfde regel als het projecttabblad Afhankelijkheden). */
export async function openBlockers(taskId: string) {
  const open = { notIn: ["DONE", "APPROVED", "CANCELLED"] as ("DONE" | "APPROVED" | "CANCELLED")[] };
  const [deps, subs] = await Promise.all([
    db.taskDependency.findMany({ where: { taskId, dependsOn: { deletedAt: null, status: open } }, include: { dependsOn: { select: { number: true, title: true } } } }),
    db.task.findMany({ where: { parentId: taskId, deletedAt: null, status: open }, select: { number: true, title: true } }),
  ]);
  return [...deps.map((d) => ({ ...d.dependsOn, subtask: false })), ...subs.map((t) => ({ ...t, subtask: true }))];
}

function assertStatusAllowed(u: CurrentUser, from: TaskStatusKey | null, to: TaskStatusKey) {
  if (to === "APPROVED" && from !== "APPROVED" && !canApproveTasks(u)) {
    throw new UserFacingError("Alleen wie mag goedkeuren kan een taak op “Goedgekeurd” zetten. Zet hem op “Ter controle”.");
  }
}

// ───────────────────────── Meldingen bij wijzigingen ─────────────────────────

const taskLink = (t: { id: string }) => `/taken/${t.id}`;
const label = (t: { number: number; title: string }) => `${formatTaskNumber(t.number)} · ${t.title}`;

// ───────────────────────── Aanmaken / wijzigen ─────────────────────────

export async function createTask(actor: CurrentUser, v: TaskInput, opts: { watcherIds?: string[] } = {}) {
  const assigneeId = v.assigneeId === undefined ? actor.id : v.assigneeId;
  await assertAssignable(actor, assigneeId, actor.id);
  const client = await assertClientVisible(actor, v.clientId);
  const status = v.status ?? "TODO";
  assertStatusAllowed(actor, null, status);
  let parent: { id: string; clientId: string | null; title: string; number: number; projectId: string | null; phaseId: string | null } | null = null;
  if (v.parentId) {
    const p = await findTaskFor(actor, v.parentId, "taken.bewerken");
    if (p.parentId) throw new UserFacingError("Een subtaak kan zelf geen subtaken hebben.");
    parent = p;
  }
  const proj = parent ? { project: parent.projectId ? { id: parent.projectId, clientId: null } : null, phaseId: parent.phaseId } : await assertProject(actor, v.projectId, v.phaseId);
  const last = await db.task.findFirst({ where: { status, deletedAt: null }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const sent: NewNotification[] = [];
  const t = await db.$transaction(async (tx) => {
    const t = await tx.task.create({
      data: {
        title: v.title, description: v.description, priority: v.priority, kind: v.kind, status,
        clientId: client?.id ?? parent?.clientId ?? proj.project?.clientId ?? null, assigneeId, createdById: actor.id, parentId: parent?.id ?? null,
        projectId: proj.project?.id ?? null, phaseId: proj.phaseId,
        dueDate: v.dueDate, estimateMinutes: v.estimate, recurrence: parent ? "NONE" : v.recurrence,
        sortOrder: (last?.sortOrder ?? 0) + 1000, completedAt: isClosed(status) ? new Date() : null,
        watchers: { create: [...new Set(opts.watcherIds ?? [])].filter((w) => w !== assigneeId).map((userId) => ({ userId })) },
      },
    });
    await logTask(tx, t.id, actor, "created", parent ? `Subtaak aangemaakt onder ${label(parent)}` : "Taak aangemaakt");
    if (parent) await logTask(tx, parent.id, actor, "subtask", `Subtaak toegevoegd: ${t.title}`);
    if (assigneeId && assigneeId !== actor.id) {
      sent.push(...await notify([{ userId: assigneeId, type: "task.assigned", title: `${actor.name} heeft je een taak gegeven: ${t.title}`, body: formatTaskNumber(t.number), href: taskLink(t), actorId: actor.id }], tx));
    }
    await writeAudit({ action: "task.create", entityType: "task", entityId: t.id, actor, summary: `Taak ${label(t)} aangemaakt` }, tx);
    return t;
  });
  await emailNotifications(sent);
  return t;
}

export async function updateTask(actor: CurrentUser, id: string, v: TaskInput) {
  const before = await findTaskFor(actor, id, "taken.bewerken");
  await assertAssignable(actor, v.assigneeId, before.assigneeId);
  const client = v.clientId === before.clientId ? null : await assertClientVisible(actor, v.clientId);
  const projectId = v.projectId === undefined ? before.projectId : v.projectId;
  const phaseId = v.phaseId === undefined ? before.phaseId : v.phaseId;
  const proj = before.parentId ? { project: null, phaseId: before.phaseId } : projectId === before.projectId && phaseId === before.phaseId ? null : await assertProject(actor, projectId, phaseId);
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    const t = await tx.task.update({
      where: { id },
      data: {
        title: v.title, description: v.description, priority: v.priority, kind: v.kind, clientId: v.clientId,
        assigneeId: v.assigneeId, dueDate: v.dueDate, estimateMinutes: v.estimate,
        ...(proj && !before.parentId ? { projectId: proj.project?.id ?? null, phaseId: proj.phaseId } : {}),
        recurrence: before.parentId ? "NONE" : v.recurrence, ...(before.recurrence !== v.recurrence ? { recurrenceSpawned: false } : {}),
      },
    });
    const changes: string[] = [];
    if (before.title !== v.title) changes.push("titel");
    if ((before.description ?? null) !== v.description) changes.push("omschrijving");
    if (before.kind !== v.kind) changes.push("soort werk");
    if ((before.estimateMinutes ?? null) !== v.estimate) changes.push(`geschatte tijd (${v.estimate ? `${minutesToHours(v.estimate)} uur` : "geen"})`);
    if (before.recurrence !== v.recurrence) changes.push("herhaling");
    if (before.clientId !== v.clientId) changes.push(client ? `klant: ${client.name}` : "klant verwijderd");
    if (proj && !before.parentId && before.projectId !== (proj.project?.id ?? null)) changes.push(proj.project && "number" in proj.project ? `project: ${formatProjectNumber(proj.project.number)} ${proj.project.name}` : "project verwijderd");
    else if (proj && !before.parentId && before.phaseId !== proj.phaseId) changes.push("projectfase");
    if (changes.length) await logTask(tx, id, actor, "updated", `Bijgewerkt: ${changes.join(", ")}`);
    if (before.priority !== v.priority) await logTask(tx, id, actor, "priority", `Prioriteit: ${TASK_PRIORITY[before.priority].label} → ${TASK_PRIORITY[v.priority].label}`);
    const day = (d: Date | null) => (d ? new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d) : "geen");
    if ((before.dueDate?.getTime() ?? null) !== (v.dueDate?.getTime() ?? null)) await logTask(tx, id, actor, "due", `Deadline: ${day(before.dueDate)} → ${day(v.dueDate)}`);
    if (before.assigneeId !== v.assigneeId) {
      const who = v.assigneeId ? await tx.user.findUnique({ where: { id: v.assigneeId }, select: { name: true } }) : null;
      await logTask(tx, id, actor, "assignee", who ? `Verantwoordelijke: ${who.name}` : "Geen verantwoordelijke meer");
      if (v.assigneeId && v.assigneeId !== actor.id) {
        sent.push(...await notify([{ userId: v.assigneeId, type: "task.assigned", title: `${actor.name} heeft je een taak gegeven: ${t.title}`, body: formatTaskNumber(t.number), href: taskLink(t), actorId: actor.id }], tx));
      }
    }
    await writeAudit({ action: "task.update", entityType: "task", entityId: id, actor, summary: `Taak ${label(t)} bijgewerkt` }, tx);
  });
  await emailNotifications(sent);
}

/**
 * Status wijzigen (ook vanaf het bord, met optionele nieuwe volgorde).
 * Afronden van een terugkerende taak maakt eenmalig de volgende aan.
 */
export async function setTaskStatus(actor: CurrentUser, id: string, status: TaskStatusKey, sortOrder?: number) {
  const before = await findTaskFor(actor, id, "taken.bewerken");
  if (!TASK_STATUS_KEYS.includes(status)) throw new UserFacingError("Onbekende status.");
  if (before.status === status) {
    if (sortOrder !== undefined) await db.task.update({ where: { id }, data: { sortOrder } });
    return { task: before, next: null };
  }
  assertStatusAllowed(actor, before.status, status);
  if (status === "DONE" || status === "APPROVED") {
    const blockers = await openBlockers(id);
    if (blockers.length) throw new UserFacingError(`Deze taak wacht nog op: ${blockers.map((b) => `${formatTaskNumber(b.number)} ${b.title}${b.subtask ? " (subtaak)" : ""}`).join(", ")}.`);
  }
  const sent: NewNotification[] = [];
  const result = await db.$transaction(async (tx) => {
    const closing = isClosed(status) && !isClosed(before.status);
    const reopening = !isClosed(status) && isClosed(before.status);
    const t = await tx.task.update({
      where: { id },
      data: { status, ...(sortOrder !== undefined ? { sortOrder } : {}), ...(closing ? { completedAt: new Date() } : reopening ? { completedAt: null } : {}) },
    });
    await logTask(tx, id, actor, "status", `Status: ${TASK_STATUS[before.status].label} → ${TASK_STATUS[status].label}`);
    const notes: NewNotification[] = [];
    const watchers = (await tx.taskWatcher.findMany({ where: { taskId: id }, select: { userId: true } })).map((w) => w.userId);
    if (status === "REVIEW") {
      for (const uid of [t.createdById, ...watchers]) if (uid) notes.push({ userId: uid, type: "task.review", title: `Ter controle: ${t.title}`, body: `${actor.name} vraagt om controle · ${formatTaskNumber(t.number)}`, href: taskLink(t), actorId: actor.id });
    }
    if (status === "DONE") {
      for (const uid of [t.createdById, t.assigneeId, ...watchers]) if (uid) notes.push({ userId: uid, type: "task.done", title: `${actor.name} heeft afgerond: ${t.title}`, body: formatTaskNumber(t.number), href: taskLink(t), actorId: actor.id });
    }
    sent.push(...await notify(notes, tx));

    // Terugkerende taak: bij afronden de volgende aanmaken (één keer).
    let next: { id: string; number: number; dueDate: Date | null } | null = null;
    if (status === "DONE" && t.recurrence !== "NONE" && !t.recurrenceSpawned) {
      const due = nextDueDate(t.dueDate ?? todayAmsterdam(), t.recurrence);
      const [watch, checklist] = await Promise.all([
        tx.taskWatcher.findMany({ where: { taskId: id } }),
        tx.taskChecklistItem.findMany({ where: { taskId: id }, orderBy: { sortOrder: "asc" } }),
      ]);
      next = await tx.task.create({
        data: {
          title: t.title, description: t.description, priority: t.priority, kind: t.kind, clientId: t.clientId, assigneeId: t.assigneeId, projectId: t.projectId, phaseId: t.phaseId,
          createdById: t.createdById, dueDate: due, estimateMinutes: t.estimateMinutes, recurrence: t.recurrence, status: "TODO", sortOrder: t.sortOrder,
          watchers: { create: watch.map((w) => ({ userId: w.userId })) },
          checklist: { create: checklist.map((c, i) => ({ text: c.text, sortOrder: i })) },
        },
        select: { id: true, number: true, dueDate: true },
      });
      await tx.task.update({ where: { id }, data: { recurrenceSpawned: true } });
      const d = due ? new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(due) : "";
      await logTask(tx, id, actor, "recurrence", `Volgende herhaling aangemaakt: ${formatTaskNumber(next.number)} (deadline ${d})`);
      await logTask(tx, next.id, actor, "created", `Automatisch aangemaakt als herhaling van ${formatTaskNumber(t.number)}`);
    }
    await writeAudit({ action: "task.status", entityType: "task", entityId: id, actor, summary: `Taak ${label(t)}: ${TASK_STATUS[status].label}`, changes: { status: { van: before.status, naar: status } } }, tx);
    return { task: t, next };
  });
  await emailNotifications(sent);
  return result;
}

export async function softDeleteTask(actor: CurrentUser, id: string) {
  const t = await findTaskFor(actor, id, "taken.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.task.update({ where: { id }, data: { deletedAt: new Date() } });
    await logTask(tx, id, actor, "deleted", "Naar de prullenbak verplaatst");
    await writeAudit({ action: "task.delete", entityType: "task", entityId: id, actor, summary: `Taak ${label(t)} naar de prullenbak verplaatst` }, tx);
  });
  return t;
}

// ───────────────────────── Betrokkenen ─────────────────────────

export async function setWatchers(actor: CurrentUser, id: string, userIds: string[]) {
  const t = await findTaskFor(actor, id, "taken.bewerken");
  const ids = [...new Set(userIds)].filter((u) => u !== t.assigneeId);
  const valid = await db.user.findMany({ where: { id: { in: ids }, status: { not: "DEACTIVATED" } }, select: { id: true, name: true } });
  if (valid.length !== ids.length) throw new UserFacingError("Een gekozen medewerker bestaat niet (meer).");
  const before = (await db.taskWatcher.findMany({ where: { taskId: id } })).map((w) => w.userId);
  const added = valid.filter((u) => !before.includes(u.id));
  await db.$transaction(async (tx) => {
    await tx.taskWatcher.deleteMany({ where: { taskId: id } });
    if (ids.length) await tx.taskWatcher.createMany({ data: ids.map((userId) => ({ taskId: id, userId })) });
    await logTask(tx, id, actor, "watchers", valid.length ? `Betrokken: ${valid.map((u) => u.name).join(", ")}` : "Geen betrokkenen meer");
  });
  return added;
}

// ───────────────────────── Checklist ─────────────────────────

export async function addChecklistItem(actor: CurrentUser, taskId: string, text: string) {
  await findTaskFor(actor, taskId, "taken.bewerken");
  const t = text.trim();
  if (!t) throw new FieldError("text", "Vul een punt in");
  if (t.length > 300) throw new FieldError("text", "Maximaal 300 tekens");
  const count = await db.taskChecklistItem.count({ where: { taskId } });
  if (count >= 100) throw new UserFacingError("Een checklist heeft maximaal 100 punten.");
  await db.taskChecklistItem.create({ data: { taskId, text: t, sortOrder: count } });
}

export async function toggleChecklistItem(actor: CurrentUser, taskId: string, itemId: string) {
  await findTaskFor(actor, taskId, "taken.bewerken");
  const item = await db.taskChecklistItem.findFirst({ where: { id: itemId, taskId } });
  if (!item) throw new UserFacingError("Dit punt bestaat niet meer.");
  await db.taskChecklistItem.update({ where: { id: itemId }, data: { done: !item.done } });
}

export async function deleteChecklistItem(actor: CurrentUser, taskId: string, itemId: string) {
  await findTaskFor(actor, taskId, "taken.bewerken");
  const n = await db.taskChecklistItem.deleteMany({ where: { id: itemId, taskId } });
  if (!n.count) throw new UserFacingError("Dit punt bestaat niet meer.");
}

// ───────────────────────── Opmerkingen en @vermeldingen ─────────────────────────

/**
 * Reactie plaatsen. Wie met @Naam wordt genoemd, krijgt een melding en wordt betrokkene
 * (zodat diegene de taak ook kan openen). Verantwoordelijke, aanmaker en betrokkenen krijgen
 * een melding van de reactie. Reacties zijn intern (nooit zichtbaar voor klanten).
 */
export async function addComment(actor: CurrentUser, taskId: string, body: string) {
  // Reageren mag iedereen die de taak kan zien.
  const t = await findTaskFor(actor, taskId, "taken.bekijken");
  const text = body.trim();
  if (!text) throw new FieldError("body", "Schrijf een reactie");
  if (text.length > 5000) throw new FieldError("body", "Maximaal 5000 tekens");
  const people = await db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, select: { id: true, name: true } });
  const mentioned = findMentions(text, people).filter((id) => id !== actor.id);
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.taskComment.create({ data: { taskId, authorId: actor.id, body: text, mentions: mentioned } });
    const watchers = (await tx.taskWatcher.findMany({ where: { taskId }, select: { userId: true } })).map((w) => w.userId);
    const newWatchers = mentioned.filter((m) => m !== t.assigneeId && !watchers.includes(m));
    if (newWatchers.length) await tx.taskWatcher.createMany({ data: newWatchers.map((userId) => ({ taskId, userId })), skipDuplicates: true });
    const snippet = text.length > 140 ? `${text.slice(0, 137)}…` : text;
    const notes: NewNotification[] = mentioned.map((userId) => ({ userId, type: "task.mention", title: `${actor.name} noemde je bij: ${t.title}`, body: snippet, href: taskLink(t), actorId: actor.id }));
    for (const uid of [t.assigneeId, t.createdById, ...watchers]) {
      if (uid && !mentioned.includes(uid)) notes.push({ userId: uid, type: "task.comment", title: `${actor.name} reageerde op: ${t.title}`, body: snippet, href: taskLink(t), actorId: actor.id });
    }
    sent.push(...await notify(notes, tx));
  });
  await emailNotifications(sent);
  return { mentioned: mentioned.length };
}

export async function deleteComment(actor: CurrentUser, taskId: string, commentId: string) {
  await findTaskFor(actor, taskId, "taken.bekijken");
  const c = await db.taskComment.findFirst({ where: { id: commentId, taskId, deletedAt: null } });
  if (!c) throw new UserFacingError("Deze reactie bestaat niet meer.");
  if (c.authorId !== actor.id && !scopeFor(actor, "taken.verwijderen")) throw new UserFacingError("Je kunt alleen je eigen reacties verwijderen.");
  await db.taskComment.update({ where: { id: commentId }, data: { deletedAt: new Date() } });
  await writeAudit({ action: "task.comment.delete", entityType: "task", entityId: taskId, actor, summary: "Reactie verwijderd", changes: { reactie: { van: c.body.slice(0, 200), naar: null } } });
}

// ───────────────────────── Afhankelijkheden ─────────────────────────

/** "Deze taak wacht op …": beide taken moeten zichtbaar zijn; kringen worden geweigerd. */
export async function addDependency(actor: CurrentUser, taskId: string, dependsOnRef: string) {
  const t = await findTaskFor(actor, taskId, "taken.bewerken");
  const where = await taskScopeWhere(actor, "taken.bekijken");
  const m = /^\s*t-?\s*0*(\d{1,7})\s*$/i.exec(dependsOnRef);
  const other = where ? await db.task.findFirst({ where: { AND: [{ deletedAt: null }, where, m ? { number: Number(m[1]) } : { id: dependsOnRef }] } }) : null;
  if (!other) throw new FieldError("dependsOn", "Taak niet gevonden (of buiten je bereik)");
  const edges = await db.taskDependency.findMany({ select: { taskId: true, dependsOnId: true } });
  if (createsCycle(t.id, other.id, edges)) throw new FieldError("dependsOn", "Dat zou een kring maken: die taak wacht (indirect) al op deze taak");
  if (edges.some((e) => e.taskId === t.id && e.dependsOnId === other.id)) return other;
  await db.$transaction(async (tx) => {
    await tx.taskDependency.create({ data: { taskId: t.id, dependsOnId: other.id } });
    await logTask(tx, t.id, actor, "dependency", `Wacht op ${label(other)}`);
  });
  return other;
}

export async function removeDependency(actor: CurrentUser, taskId: string, dependsOnId: string) {
  await findTaskFor(actor, taskId, "taken.bewerken");
  const d = await db.taskDependency.findUnique({ where: { taskId_dependsOnId: { taskId, dependsOnId } }, include: { dependsOn: { select: { number: true, title: true } } } });
  if (!d) throw new UserFacingError("Deze afhankelijkheid bestaat niet meer.");
  await db.$transaction(async (tx) => {
    await tx.taskDependency.delete({ where: { taskId_dependsOnId: { taskId, dependsOnId } } });
    await logTask(tx, taskId, actor, "dependency", `Wacht niet meer op ${label(d.dependsOn)}`);
  });
}

// ───────────────────────── Opties voor formulieren ─────────────────────────

export async function taskFormOptions(u: CurrentUser) {
  const [people, clientWhere] = await Promise.all([
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    clientScopeWhere(u, "klanten.bekijken"),
  ]);
  const clients = clientWhere ? await db.client.findMany({ where: { AND: [{ deletedAt: null }, clientWhere] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  const projectWhere = await projectScopeWhere(u, "projecten.bekijken");
  const projects = projectWhere ? await db.project.findMany({
    where: { AND: [{ deletedAt: null, status: { notIn: ["CLOSED", "CANCELLED"] } }, projectWhere] }, orderBy: { name: "asc" },
    select: { id: true, number: true, name: true, clientId: true, phases: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true } } },
  }) : [];
  return {
    people: people.map((p) => ({ value: p.id, label: p.name })),
    clients: clients.map((c) => ({ value: c.id, label: c.name })),
    projects: projects.map((p) => ({ value: p.id, label: `${formatProjectNumber(p.number)} ${p.name}`, clientId: p.clientId, phases: p.phases.map((ph) => ({ value: ph.id, label: ph.name })) })),
    canAssign: canAssignTasks(u),
    canApprove: canApproveTasks(u),
    meId: u.id,
  };
}
export type TaskFormOptions = Awaited<ReturnType<typeof taskFormOptions>>;

// ───────────────────────── Lijst & filters ─────────────────────────

export type TaskFilters = { view: string; q?: string; status?: string; priority?: string; kind?: string; assignee?: string; client?: string; project?: string };

export function taskFiltersFromParams(sp: Record<string, string | string[] | undefined>): TaskFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 120) : undefined);
  return { view: one("weergave") ?? "mijn", q: one("q"), status: one("status"), priority: one("prioriteit"), kind: one("soort"), assignee: one("verantwoordelijke"), client: one("klant"), project: one("project") };
}

export function taskFilterWhere(meId: string, f: TaskFilters): Prisma.TaskWhereInput[] {
  const and: Prisma.TaskWhereInput[] = [{ deletedAt: null }];
  if (f.view === "mijn") and.push({ assigneeId: meId });
  else if (f.view === "betrokken") and.push({ OR: [{ watchers: { some: { userId: meId } } }, { createdById: meId, NOT: { assigneeId: meId } }] });
  else if (f.view === "zonder") and.push({ assigneeId: null });
  else if (f.view === "herhalend") and.push({ recurrence: { not: "NONE" } });
  if (f.status === "open" || !f.status) and.push({ status: { notIn: ["DONE", "CANCELLED"] } });
  else if (f.status !== "alle" && (TASK_STATUS_KEYS as string[]).includes(f.status)) and.push({ status: f.status as TaskStatusKey });
  if (f.priority && (TASK_PRIORITY_KEYS as string[]).includes(f.priority)) and.push({ priority: f.priority as TaskPriorityKey });
  if (f.kind && (TASK_KIND_KEYS as string[]).includes(f.kind)) and.push({ kind: f.kind as TaskKindKey });
  if (f.assignee) and.push({ assigneeId: f.assignee });
  if (f.client) and.push({ clientId: f.client });
  if (f.project) and.push({ projectId: f.project });
  const q = f.q?.trim();
  if (q) {
    const m = /^\s*t-?\s*0*(\d{1,7})\s*$/i.exec(q);
    and.push({ OR: [{ title: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, ...(m ? [{ number: Number(m[1]) }] : [])] });
  }
  return and;
}

/** Standaardvolgorde: urgent/te laat eerst, daarna deadline, dan nieuwste. */
export const TASK_ORDER: Prisma.TaskOrderByWithRelationInput[] = [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }, { createdAt: "desc" }];

/** Gegevens voor een taakregel/kaart. */
export const TASK_ROW_INCLUDE = {
  assignee: { select: { id: true, name: true, avatarUpdatedAt: true } },
  client: { select: { id: true, name: true } },
  parent: { select: { id: true, number: true, title: true } },
  _count: { select: { subtasks: { where: { deletedAt: null } }, comments: { where: { deletedAt: null } } } },
  checklist: { select: { done: true } },
  subtasks: { where: { deletedAt: null }, select: { status: true } },
  project: { select: { id: true, number: true, name: true } },
  phase: { select: { id: true, name: true } },
  blockedBy: { select: { dependsOn: { select: { status: true, deletedAt: true } } } },
} satisfies Prisma.TaskInclude;

// ───────────────────────── Weergavegegevens ─────────────────────────

type RowSource = Prisma.TaskGetPayload<{ include: typeof TASK_ROW_INCLUDE }>;
export type TaskRowData = {
  id: string; number: number; title: string; status: TaskStatusKey; priority: TaskPriorityKey; kind: TaskKindKey; recurrence: TaskRecurrenceKey;
  dueDate: string | null; sortOrder: number;
  assignee: { id: string; name: string; avatar: string | null } | null; client: { id: string; name: string } | null;
  parent: { id: string; number: number; title: string } | null;
  subtasks: { done: number; total: number }; checklist: { done: number; total: number }; comments: number;
  project: { id: string; number: number; name: string } | null; phase: { id: string; name: string } | null; blocked: number;
};
export function toTaskRow(t: RowSource): TaskRowData {
  return {
    id: t.id, number: t.number, title: t.title, status: t.status, priority: t.priority, kind: t.kind, recurrence: t.recurrence,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null, sortOrder: t.sortOrder,
    assignee: t.assignee ? { id: t.assignee.id, name: t.assignee.name, avatar: t.assignee.avatarUpdatedAt ? `/api/avatar/${t.assignee.id}?v=${t.assignee.avatarUpdatedAt.getTime()}` : null } : null,
    client: t.client, parent: t.parent,
    subtasks: { done: t.subtasks.filter((s) => isClosed(s.status)).length, total: t.subtasks.length },
    checklist: { done: t.checklist.filter((c) => c.done).length, total: t.checklist.length },
    comments: t._count.comments,
    project: t.project, phase: t.phase,
    blocked: t.blockedBy.filter((b) => !b.dependsOn.deletedAt && !["DONE", "APPROVED", "CANCELLED"].includes(b.dependsOn.status)).length,
  };
}
