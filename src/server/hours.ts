import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { Permission } from "@/lib/permissions";
import { TIME_KIND, WORK_TYPES, formatHours, parseDuration, timerMinutes, type TimeKindKey } from "@/lib/hours";
import { todayAmsterdam } from "@/lib/tasks";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { projectScopeWhere } from "@/server/projects";
import { taskScopeWhere } from "@/server/tasks";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";

export class FieldError extends Error { constructor(public field: string, message: string) { super(message); } }

// ───────────────────────── Bereik ─────────────────────────

/**
 * Welke urenregistraties vallen binnen het bereik van een recht?
 *  alles → iedereen; team → afdelingsgenoten + eigen; vakgebied → collega's met een gedeeld vakgebied + eigen;
 *  toegewezen → eigen + uren op projecten waarvan je projectleider bent; eigen → alleen eigen.
 */
export async function timeScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.TimeEntryWhereInput | null> {
  const scope = scopeFor(u, p);
  if (!scope) return null;
  if (scope === "alles") return {};
  if (scope === "eigen") return { userId: u.id };
  if (scope === "toegewezen") return { OR: [{ userId: u.id }, { project: { leadId: u.id } }] };
  const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true, disciplines: { select: { disciplineId: true } } } });
  if (scope === "team" && me?.departmentId) return { OR: [{ userId: u.id }, { user: { departmentId: me.departmentId } }] };
  const ids = me?.disciplines.map((d) => d.disciplineId) ?? [];
  if (scope === "vakgebied" && ids.length) return { OR: [{ userId: u.id }, { user: { disciplines: { some: { disciplineId: { in: ids } } } } }] };
  return { userId: u.id };
}

/** Wie mag goedkeuren: uren van anderen binnen het bereik; met bereik "alles" ook de eigen uren. */
export const canApproveHours = (u: CurrentUser) => !!scopeFor(u, "uren.goedkeuren");
const autoApproved = (u: CurrentUser) => scopeFor(u, "uren.goedkeuren") === "alles";

// ───────────────────────── Koppelingen controleren ─────────────────────────

/** Klant, project en taak moeten binnen het bereik van de medewerker vallen; een taak bepaalt project en klant. */
export async function resolveLinks(u: CurrentUser, v: { clientId: string | null; projectId: string | null; taskId: string | null }) {
  let { clientId, projectId } = v;
  if (v.taskId) {
    const where = await taskScopeWhere(u, "taken.bekijken");
    const t = where ? await db.task.findFirst({ where: { AND: [{ id: v.taskId, deletedAt: null }, where] }, select: { id: true, projectId: true, clientId: true } }) : null;
    if (!t) throw new FieldError("taskId", "Deze taak bestaat niet of valt buiten je bereik");
    projectId = t.projectId ?? projectId;
    clientId = t.clientId ?? clientId;
  }
  if (projectId) {
    const where = await projectScopeWhere(u, "projecten.bekijken");
    const p = where ? await db.project.findFirst({ where: { AND: [{ id: projectId, deletedAt: null }, where] }, select: { id: true, clientId: true } }) : null;
    if (!p) throw new FieldError("projectId", "Dit project bestaat niet of valt buiten je bereik");
    clientId = p.clientId ?? clientId;
  }
  // Een zelf gekozen klant (zonder taak/project) moet binnen het klantbereik vallen.
  // Is de klant afgeleid van een zichtbare taak of project, dan is dat voldoende.
  if (clientId && clientId === v.clientId && !v.taskId && !projectId) {
    const where = await clientScopeWhere(u, "klanten.bekijken");
    const c = where ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, where] }, select: { id: true } }) : null;
    if (!c) throw new FieldError("clientId", "Deze klant bestaat niet of valt buiten je bereik");
  }
  return { clientId, projectId, taskId: v.taskId };
}

// ───────────────────────── Invoer ─────────────────────────

const id = z.string().trim().transform((v) => v || null);
export const timeSchema = z.object({
  date: z.string().trim().min(1, "Kies een datum").transform((v) => new Date(`${v}T00:00:00Z`)).refine((d) => !isNaN(d.getTime()), "Ongeldige datum")
    .refine((d) => d.getTime() <= todayAmsterdam().getTime() + 7 * 86_400_000, "Uren boek je niet verder dan een week vooruit"),
  duration: z.string().transform((v, ctx) => {
    const m = parseDuration(v);
    if (m === null || m <= 0) { ctx.addIssue({ code: "custom", message: "Vul de tijd in, bijv. 1,5 of 1:30" }); return z.NEVER; }
    if (m > 24 * 60) { ctx.addIssue({ code: "custom", message: "Maximaal 24 uur per registratie" }); return z.NEVER; }
    return m;
  }),
  description: z.string().trim().min(2, "Omschrijf de werkzaamheden").max(500, "Maximaal 500 tekens"),
  clientId: id, projectId: id, taskId: id,
  workType: z.string().trim().max(60).transform((v) => (v && WORK_TYPES.includes(v) ? v : v || null)),
  billable: z.string().optional().transform((v) => v === "on" || v === "true"),
  kind: z.enum(Object.keys(TIME_KIND) as [TimeKindKey, ...TimeKindKey[]]).default("CONTRACT"),
});
export type TimeInput = z.infer<typeof timeSchema>;

async function dayTotal(userId: string, date: Date, exceptId?: string) {
  const r = await db.timeEntry.aggregate({ where: { userId, date, ...(exceptId ? { id: { not: exceptId } } : {}) }, _sum: { minutes: true } });
  return r._sum.minutes ?? 0;
}

export async function createTimeEntry(actor: CurrentUser, v: TimeInput, opts: { viaTimer?: boolean } = {}) {
  const links = await resolveLinks(actor, v);
  if ((await dayTotal(actor.id, v.date)) + v.duration > 24 * 60) throw new FieldError("duration", "Daarmee kom je boven de 24 uur op deze dag");
  const approved = autoApproved(actor);
  const e = await db.timeEntry.create({
    data: {
      userId: actor.id, date: v.date, minutes: v.duration, description: v.description, ...links, workType: v.workType, billable: v.billable,
      kind: v.kind, viaTimer: !!opts.viaTimer, status: approved ? "APPROVED" : "PENDING", ...(approved ? { reviewedById: actor.id, reviewedAt: new Date(), reviewNote: "Automatisch goedgekeurd (eigen uren met volledig goedkeurrecht)" } : {}),
    },
  });
  await writeAudit({ action: "time.create", entityType: "time_entry", entityId: e.id, actor, summary: `${formatHours(e.minutes)} uur geboekt: ${e.description}` });
  return e;
}

/** Eigen registratie wijzigen zolang die niet is goedgekeurd; een afgekeurde gaat opnieuw ter goedkeuring. */
export async function updateTimeEntry(actor: CurrentUser, entryId: string, v: TimeInput) {
  const before = await db.timeEntry.findUnique({ where: { id: entryId } });
  if (!before || before.userId !== actor.id) throw new ForbiddenError();
  if (before.status === "APPROVED" && !autoApproved(actor)) throw new UserFacingError("Goedgekeurde uren kun je niet meer wijzigen. Vraag degene die goedkeurt om ze af te keuren.");
  const links = await resolveLinks(actor, v);
  if ((await dayTotal(actor.id, v.date, entryId)) + v.duration > 24 * 60) throw new FieldError("duration", "Daarmee kom je boven de 24 uur op deze dag");
  await db.timeEntry.update({
    where: { id: entryId },
    data: { date: v.date, minutes: v.duration, description: v.description, ...links, workType: v.workType, billable: v.billable, kind: v.kind,
      ...(before.status === "REJECTED" ? { status: "PENDING", reviewNote: null, reviewedAt: null, reviewedById: null } : {}) },
  });
  await writeAudit({ action: "time.update", entityType: "time_entry", entityId: entryId, actor, summary: `Urenregistratie bijgewerkt (${formatHours(v.duration)} uur)`,
    changes: before.minutes !== v.duration ? { minuten: { van: before.minutes, naar: v.duration } } : undefined });
}

export async function deleteTimeEntry(actor: CurrentUser, entryId: string) {
  const e = await db.timeEntry.findUnique({ where: { id: entryId } });
  if (!e || e.userId !== actor.id) throw new ForbiddenError();
  if (e.status === "APPROVED" && !autoApproved(actor)) throw new UserFacingError("Goedgekeurde uren kun je niet verwijderen.");
  await db.timeEntry.delete({ where: { id: entryId } });
  await writeAudit({ action: "time.delete", entityType: "time_entry", entityId: entryId, actor, summary: `Urenregistratie verwijderd (${formatHours(e.minutes)} uur, ${e.description})` });
}

/** Goedkeuren of afkeuren (met reden) binnen het eigen bereik. */
export async function reviewTimeEntries(actor: CurrentUser, ids: string[], decision: "APPROVED" | "REJECTED", note: string) {
  const where = await timeScopeWhere(actor, "uren.goedkeuren");
  if (!where) throw new ForbiddenError();
  const n = note.trim().slice(0, 500);
  if (decision === "REJECTED" && n.length < 3) throw new FieldError("note", "Geef aan waarom de uren worden afgekeurd");
  const entries = await db.timeEntry.findMany({ where: { AND: [{ id: { in: ids }, status: { not: decision } }, where] }, include: { user: { select: { id: true, name: true } } } });
  const own = entries.filter((e) => e.userId === actor.id);
  if (own.length && !autoApproved(actor)) throw new UserFacingError("Je kunt je eigen uren niet zelf beoordelen.");
  if (!entries.length) return 0;
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.timeEntry.updateMany({ where: { id: { in: entries.map((e) => e.id) } }, data: { status: decision, reviewedById: actor.id, reviewedAt: new Date(), reviewNote: decision === "REJECTED" ? n : null } });
    if (decision === "REJECTED") {
      const byUser = new Map<string, number>();
      for (const e of entries) byUser.set(e.userId, (byUser.get(e.userId) ?? 0) + 1);
      sent.push(...await notify([...byUser.entries()].map(([userId, count]) => ({
        userId, type: "hours.rejected" as const, title: `${actor.name} heeft ${count === 1 ? "een urenregistratie" : `${count} urenregistraties`} afgekeurd`, body: n, href: "/uren", actorId: actor.id,
      })), tx));
    }
    await writeAudit({ action: decision === "APPROVED" ? "time.approve" : "time.reject", entityType: "time_entry", actor,
      summary: `${entries.length} urenregistratie(s) ${decision === "APPROVED" ? "goedgekeurd" : "afgekeurd"} (${[...new Set(entries.map((e) => e.user.name))].join(", ")})` }, tx);
  });
  await emailNotifications(sent);
  return entries.length;
}

// ───────────────────────── Timer ─────────────────────────

export async function startTimer(actor: CurrentUser, v: { description: string | null; clientId: string | null; projectId: string | null; taskId: string | null }) {
  const links = await resolveLinks(actor, v);
  const running = await db.runningTimer.findUnique({ where: { userId: actor.id } });
  let saved: { minutes: number } | null = null;
  if (running) saved = await stopTimer(actor, { save: true });
  await db.runningTimer.create({ data: { userId: actor.id, startedAt: new Date(), description: v.description?.slice(0, 300) ?? null, ...links } });
  return { saved };
}

/**
 * Timer stoppen: als registratie opslaan (op de startdag) of weggooien.
 * Zonder omschrijving wordt de taaktitel gebruikt; zonder beide "Werkzaamheden (timer)".
 */
export async function stopTimer(actor: CurrentUser, opts: { save: boolean; description?: string | null }) {
  const t = await db.runningTimer.findUnique({ where: { userId: actor.id } });
  if (!t) throw new UserFacingError("Er loopt geen timer.");
  await db.runningTimer.delete({ where: { userId: actor.id } });
  if (!opts.save) return null;
  const minutes = Math.min(timerMinutes(t.startedAt), 24 * 60);
  const task = t.taskId ? await db.task.findUnique({ where: { id: t.taskId }, select: { title: true } }) : null;
  const description = (opts.description ?? t.description ?? task?.title ?? "Werkzaamheden (timer)").trim().slice(0, 500) || "Werkzaamheden (timer)";
  const date = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(t.startedAt)}T00:00:00Z`);
  const approved = autoApproved(actor);
  const e = await db.timeEntry.create({
    data: { userId: actor.id, date, minutes, description, clientId: t.clientId, projectId: t.projectId, taskId: t.taskId, viaTimer: true, kind: t.clientId ? "CONTRACT" : "INTERNAL", billable: !!t.clientId,
      status: approved ? "APPROVED" : "PENDING", ...(approved ? { reviewedById: actor.id, reviewedAt: new Date() } : {}) },
  });
  await writeAudit({ action: "time.create", entityType: "time_entry", entityId: e.id, actor, summary: `${formatHours(minutes)} uur geboekt via timer: ${description}` });
  return { minutes };
}

export async function runningTimer(userId: string) {
  const t = await db.runningTimer.findUnique({ where: { userId } });
  if (!t) return null;
  const [task, project, client] = await Promise.all([
    t.taskId ? db.task.findUnique({ where: { id: t.taskId }, select: { id: true, title: true } }) : null,
    t.projectId ? db.project.findUnique({ where: { id: t.projectId }, select: { id: true, name: true } }) : null,
    t.clientId ? db.client.findUnique({ where: { id: t.clientId }, select: { id: true, name: true } }) : null,
  ]);
  return { startedAt: t.startedAt.toISOString(), description: t.description, label: task?.title ?? project?.name ?? client?.name ?? null, href: task ? `/taken/${task.id}` : project ? `/projecten/${project.id}` : client ? `/klanten/${client.id}` : null };
}
export type RunningTimerInfo = Awaited<ReturnType<typeof runningTimer>>;

/** Opties voor het formulier "Uren boeken". */
export async function timeFormOptions(u: CurrentUser) {
  const [clientWhere, projectWhere, taskWhere] = await Promise.all([clientScopeWhere(u, "klanten.bekijken"), projectScopeWhere(u, "projecten.bekijken"), taskScopeWhere(u, "taken.bekijken")]);
  const [clients, projects, tasks] = await Promise.all([
    clientWhere ? db.client.findMany({ where: { AND: [{ deletedAt: null }, clientWhere] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    projectWhere ? db.project.findMany({ where: { AND: [{ deletedAt: null, status: { notIn: ["CLOSED", "CANCELLED"] } }, projectWhere] }, orderBy: { name: "asc" }, select: { id: true, name: true, clientId: true } }) : [],
    taskWhere ? db.task.findMany({ where: { AND: [{ deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] } }, taskWhere, { OR: [{ assigneeId: u.id }, { watchers: { some: { userId: u.id } } }] }] }, orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, title: true, number: true, projectId: true, clientId: true } }) : [],
  ]);
  return {
    clients: clients.map((c) => ({ value: c.id, label: c.name })),
    projects: projects.map((p) => ({ value: p.id, label: p.name, clientId: p.clientId })),
    tasks: tasks.map((t) => ({ value: t.id, label: `T-${String(t.number).padStart(4, "0")} ${t.title}`, projectId: t.projectId, clientId: t.clientId })),
  };
}
export type TimeFormOptions = Awaited<ReturnType<typeof timeFormOptions>>;
