import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { parseEuroToCents } from "@/lib/format";
import { hoursToMinutes } from "@/lib/organization";
import type { Permission } from "@/lib/permissions";
import {
  DELIVERABLE_STATUS, DELIVERABLE_STATUS_KEYS, PROJECT_STATUS, PROJECT_STATUS_KEYS, formatProjectNumber,
  type DeliverableStatusKey, type ProjectStatusKey,
} from "@/lib/projects";
import { TASK_PRIORITY_KEYS, type TaskPriorityKey } from "@/lib/tasks";

const normalizeTitle = (v: string, max: number) => v.trim().replace(/\s+/g, " ").slice(0, max);
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";

type Tx = Prisma.TransactionClient;
type Actor = { id: string; name: string };

// ───────────────────────── Rechten per bereik ─────────────────────────

/**
 * Welke projecten vallen binnen het bereik van een recht?
 *  alles → alle; vakgebied/team → toegewezen + projecten met collega's uit hetzelfde vakgebied/team;
 *  toegewezen → projectleider, teamlid of aanmaker; eigen → projectleider of aanmaker.
 */
export async function projectScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.ProjectWhereInput | null> {
  const scope = scopeFor(u, p);
  if (!scope) return null;
  if (scope === "alles") return {};
  if (scope === "eigen") return { OR: [{ leadId: u.id }, { createdById: u.id }] };
  const assigned: Prisma.ProjectWhereInput[] = [{ leadId: u.id }, { createdById: u.id }, { members: { some: { userId: u.id } } }];
  if (scope === "toegewezen") return { OR: assigned };
  const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true, disciplines: { select: { disciplineId: true } } } });
  if (scope === "team" && me?.departmentId) {
    const c: Prisma.UserWhereInput = { departmentId: me.departmentId };
    return { OR: [...assigned, { lead: c }, { members: { some: { user: c } } }] };
  }
  const ids = me?.disciplines.map((d) => d.disciplineId) ?? [];
  if (scope === "vakgebied" && ids.length) {
    return { OR: [...assigned, { members: { some: { disciplines: { some: { disciplineId: { in: ids } } } } } }] };
  }
  return { OR: assigned };
}

export async function findProjectFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await projectScopeWhere(u, p);
  const pr = where ? await db.project.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!pr) {
    if (mode === "page") notFound();
    throw new ForbiddenError();
  }
  return pr;
}

/** Projectbudget in euro's is gevoelig (projectbudgetten.bekijken); urenbudget ziet het hele team. */
export const canSeeBudget = (u: CurrentUser) => !!scopeFor(u, "projectbudgetten.bekijken");
export const canEditBudget = (u: CurrentUser) => !!scopeFor(u, "projectbudgetten.bewerken");
export const canAssignProjects = (u: CurrentUser) => !!scopeFor(u, "projecten.toewijzen");
/** Templates zijn organisatie-instellingen: wie alle projecten mag bewerken. */
export const canManageTemplates = (u: CurrentUser) => scopeFor(u, "projecten.bewerken") === "alles";

async function logProject(tx: Tx, projectId: string, actor: Actor | null, type: string, summary: string) {
  await tx.projectEvent.create({ data: { projectId, type, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}
const link = (p: { id: string }) => `/projecten/${p.id}`;
const label = (p: { number: number; name: string }) => `${formatProjectNumber(p.number)} · ${p.name}`;

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).transform((v) => v || null);
const optDate = z.string().trim().transform((v) => (v ? new Date(v + "T00:00:00Z") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum");

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Geef het project een naam").max(160),
  clientId: z.string().trim().transform((v) => v || null),
  templateId: z.string().trim().transform((v) => v || null).optional(),
  projectType: optText(60),
  leadId: z.string().trim().transform((v) => v || null),
  status: z.enum(PROJECT_STATUS_KEYS as [ProjectStatusKey, ...ProjectStatusKey[]]).default("PLANNED"),
  priority: z.enum(TASK_PRIORITY_KEYS as [TaskPriorityKey, ...TaskPriorityKey[]]).default("NORMAL"),
  briefing: optText(20000),
  startDate: optDate,
  deadline: optDate,
  budget: z.string().trim().optional().transform((v, ctx) => {
    if (v === undefined) return undefined; // veld niet getoond (geen budgetrechten)
    if (!v) return null;
    const c = parseEuroToCents(v);
    if (c === null || c < 0) { ctx.addIssue({ code: "custom", message: "Vul een bedrag in, bijv. 4.500" }); return z.NEVER; }
    return c;
  }),
  hoursBudget: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const m = hoursToMinutes(v);
    if (m === null || m <= 0 || m > 100_000 * 60) { ctx.addIssue({ code: "custom", message: "Vul een aantal uren in, bijv. 40" }); return z.NEVER; }
    return m;
  }),
  internalNotes: optText(5000),
}).refine((v) => !v.startDate || !v.deadline || v.deadline >= v.startDate, { message: "De deadline ligt voor de startdatum", path: ["deadline"] });
export type ProjectInput = z.infer<typeof projectSchema>;

export class FieldError extends Error { constructor(public field: string, message: string) { super(message); } }

async function assertClientVisible(u: CurrentUser, clientId: string | null) {
  if (!clientId) return null;
  const where = await clientScopeWhere(u, "klanten.bekijken");
  const c = where ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, where] }, select: { id: true, name: true } }) : null;
  if (!c) throw new FieldError("clientId", "Deze klant bestaat niet of valt buiten je bereik");
  return c;
}

async function assertUser(id: string | null, field: string) {
  if (id && !(await db.user.findFirst({ where: { id, status: { in: ["ACTIVE", "INVITED", "PREPARED"] } } }))) throw new FieldError(field, "Deze medewerker bestaat niet (meer)");
}

// ───────────────────────── Aanmaken / wijzigen ─────────────────────────

/** Nieuw project; met een template worden de fases en standaardtaken meteen klaargezet. */
export async function createProject(actor: CurrentUser, v: ProjectInput) {
  const leadId = canAssignProjects(actor) ? v.leadId : actor.id;
  await assertUser(leadId, "leadId");
  const client = await assertClientVisible(actor, v.clientId);
  const template = v.templateId ? await db.projectTemplate.findUnique({ where: { id: v.templateId }, include: { phases: { orderBy: { sortOrder: "asc" } } } }) : null;
  if (v.templateId && !template) throw new FieldError("templateId", "Deze template bestaat niet (meer)");
  const budget = canEditBudget(actor) ? v.budget ?? null : null;
  const sent: NewNotification[] = [];
  const p = await db.$transaction(async (tx) => {
    const p = await tx.project.create({
      data: {
        name: v.name, clientId: client?.id ?? null, templateId: template?.id ?? null, projectType: v.projectType ?? template?.projectType ?? null,
        leadId, status: v.status, priority: v.priority, briefing: v.briefing, startDate: v.startDate, deadline: v.deadline,
        budgetCents: budget, hoursBudgetMinutes: v.hoursBudget, internalNotes: v.internalNotes, createdById: actor.id,
      },
    });
    let firstPhase = true;
    for (const ph of template?.phases ?? []) {
      const phase = await tx.projectPhase.create({ data: { projectId: p.id, name: ph.name, sortOrder: ph.sortOrder, status: firstPhase && v.status === "ACTIVE" ? "ACTIVE" : "TODO" } });
      firstPhase = false;
      for (const title of ph.taskTitles) {
        const t = await tx.task.create({
          data: { title, projectId: p.id, phaseId: phase.id, clientId: client?.id ?? null, kind: client ? "CLIENT" : "INTERNAL", assigneeId: leadId, createdById: actor.id, status: "TODO" },
        });
        await tx.taskEvent.create({ data: { taskId: t.id, type: "created", summary: `Aangemaakt vanuit template ${template!.name} (fase ${ph.name})`, actorId: actor.id, actorLabel: actor.name } });
      }
    }
    await logProject(tx, p.id, actor, "created", template ? `Project aangemaakt vanuit template ${template.name}` : "Project aangemaakt");
    if (leadId && leadId !== actor.id) sent.push(...await notify([{ userId: leadId, type: "project.member", title: `Je bent projectleider van ${p.name}`, body: formatProjectNumber(p.number), href: link(p), actorId: actor.id }], tx));
    await writeAudit({ action: "project.create", entityType: "project", entityId: p.id, actor, summary: `Project ${label(p)} aangemaakt` }, tx);
    return p;
  }, { timeout: 30_000 });
  await emailNotifications(sent);
  return p;
}

export async function updateProject(actor: CurrentUser, id: string, v: ProjectInput) {
  const before = await findProjectFor(actor, id, "projecten.bewerken");
  if (before.leadId !== v.leadId) {
    if (!canAssignProjects(actor)) throw new FieldError("leadId", "Je mag de projectleider niet wijzigen");
    await assertUser(v.leadId, "leadId");
  }
  const client = before.clientId === v.clientId ? null : await assertClientVisible(actor, v.clientId);
  const budgetChanged = v.budget !== undefined && v.budget !== before.budgetCents;
  if (budgetChanged && !canEditBudget(actor)) throw new FieldError("budget", "Je mag het projectbudget niet wijzigen");
  const closing = (v.status === "CLOSED" || v.status === "CANCELLED") && before.status !== v.status;
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    const p = await tx.project.update({
      where: { id },
      data: {
        name: v.name, clientId: v.clientId, projectType: v.projectType, leadId: v.leadId, status: v.status, priority: v.priority,
        briefing: v.briefing, startDate: v.startDate, deadline: v.deadline, hoursBudgetMinutes: v.hoursBudget, internalNotes: v.internalNotes,
        ...(budgetChanged ? { budgetCents: v.budget } : {}),
        ...(closing ? { completedAt: new Date() } : v.status !== "CLOSED" && v.status !== "CANCELLED" ? { completedAt: null } : {}),
      },
    });
    if (before.status !== v.status) await logProject(tx, id, actor, "status", `Status: ${PROJECT_STATUS[before.status].label} → ${PROJECT_STATUS[v.status].label}`);
    if (before.leadId !== v.leadId) {
      const who = v.leadId ? await tx.user.findUnique({ where: { id: v.leadId }, select: { name: true } }) : null;
      await logProject(tx, id, actor, "lead", who ? `Projectleider: ${who.name}` : "Geen projectleider meer");
      if (v.leadId && v.leadId !== actor.id) sent.push(...await notify([{ userId: v.leadId, type: "project.member", title: `Je bent projectleider van ${p.name}`, body: formatProjectNumber(p.number), href: link(p), actorId: actor.id }], tx));
    }
    const changed: string[] = [];
    if (before.name !== v.name) changed.push("naam");
    if ((before.briefing ?? null) !== v.briefing) changed.push("briefing");
    if (before.clientId !== v.clientId) changed.push(client ? `klant: ${client.name}` : "klant verwijderd");
    if ((before.deadline?.getTime() ?? null) !== (v.deadline?.getTime() ?? null)) changed.push("deadline");
    if ((before.startDate?.getTime() ?? null) !== (v.startDate?.getTime() ?? null)) changed.push("startdatum");
    if ((before.hoursBudgetMinutes ?? null) !== v.hoursBudget) changed.push("urenbudget");
    if (budgetChanged) changed.push("projectbudget");
    if (before.priority !== v.priority) changed.push("prioriteit");
    if (changed.length) await logProject(tx, id, actor, "updated", `Bijgewerkt: ${changed.join(", ")}`);
    await writeAudit({ action: "project.update", entityType: "project", entityId: id, actor, summary: `Project ${label(p)} bijgewerkt`,
      changes: budgetChanged ? { budget: { van: before.budgetCents, naar: v.budget } } : undefined }, tx);
  });
  await emailNotifications(sent);
}

export async function softDeleteProject(actor: CurrentUser, id: string) {
  const p = await findProjectFor(actor, id, "projecten.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.project.update({ where: { id }, data: { deletedAt: new Date() } });
    await logProject(tx, id, actor, "deleted", "Naar de prullenbak verplaatst");
    await writeAudit({ action: "project.delete", entityType: "project", entityId: id, actor, summary: `Project ${label(p)} naar de prullenbak verplaatst` }, tx);
  });
  return p;
}

// ───────────────────────── Fases ─────────────────────────

/** Fase afronden: de volgende fase wordt actief. Heropenen kan ook. */
export async function setPhaseStatus(actor: CurrentUser, projectId: string, phaseId: string, done: boolean) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const phases = await db.projectPhase.findMany({ where: { projectId }, orderBy: { sortOrder: "asc" } });
  const ph = phases.find((x) => x.id === phaseId);
  if (!ph) throw new UserFacingError("Deze fase bestaat niet meer.");
  await db.$transaction(async (tx) => {
    if (done) {
      await tx.projectPhase.update({ where: { id: phaseId }, data: { status: "DONE", completedAt: new Date() } });
      const next = phases.find((x) => x.sortOrder > ph.sortOrder && x.status !== "DONE");
      if (next && next.status === "TODO") await tx.projectPhase.update({ where: { id: next.id }, data: { status: "ACTIVE" } });
      await logProject(tx, projectId, actor, "phase", `Fase ${ph.name} afgerond${next ? `; ${next.name} is gestart` : ""}`);
      if (!next) await logProject(tx, projectId, actor, "phase", "Alle fases zijn afgerond");
    } else {
      await tx.projectPhase.update({ where: { id: phaseId }, data: { status: "ACTIVE", completedAt: null } });
      await logProject(tx, projectId, actor, "phase", `Fase ${ph.name} heropend`);
    }
  });
}

export async function savePhase(actor: CurrentUser, projectId: string, v: { id?: string | null; name: string; dueDate: Date | null }) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const name = normalizeTitle(v.name, 80);
  if (!name) throw new FieldError("name", "Geef de fase een naam");
  if (v.id) {
    const n = await db.projectPhase.updateMany({ where: { id: v.id, projectId }, data: { name, dueDate: v.dueDate } });
    if (!n.count) throw new UserFacingError("Deze fase bestaat niet meer.");
    return;
  }
  const last = await db.projectPhase.findFirst({ where: { projectId }, orderBy: { sortOrder: "desc" } });
  await db.$transaction(async (tx) => {
    await tx.projectPhase.create({ data: { projectId, name, dueDate: v.dueDate, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    await logProject(tx, projectId, actor, "phase", `Fase ${name} toegevoegd`);
  });
}

export async function deletePhase(actor: CurrentUser, projectId: string, phaseId: string) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const ph = await db.projectPhase.findFirst({ where: { id: phaseId, projectId }, include: { _count: { select: { tasks: { where: { deletedAt: null } } } } } });
  if (!ph) throw new UserFacingError("Deze fase bestaat niet meer.");
  await db.$transaction(async (tx) => {
    await tx.projectPhase.delete({ where: { id: phaseId } }); // taken blijven bij het project, zonder fase
    await logProject(tx, projectId, actor, "phase", `Fase ${ph.name} verwijderd${ph._count.tasks ? ` (${ph._count.tasks} taken zonder fase)` : ""}`);
  });
}

export async function movePhase(actor: CurrentUser, projectId: string, phaseId: string, dir: -1 | 1) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const phases = await db.projectPhase.findMany({ where: { projectId }, orderBy: { sortOrder: "asc" } });
  const i = phases.findIndex((x) => x.id === phaseId), j = i + dir;
  if (i < 0 || j < 0 || j >= phases.length) return;
  await db.$transaction([
    db.projectPhase.update({ where: { id: phases[i].id }, data: { sortOrder: phases[j].sortOrder } }),
    db.projectPhase.update({ where: { id: phases[j].id }, data: { sortOrder: phases[i].sortOrder } }),
  ]);
}

// ───────────────────────── Mijlpalen ─────────────────────────

export async function saveMilestone(actor: CurrentUser, projectId: string, v: { id?: string | null; title: string; dueDate: Date | null; phaseId: string | null }) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const title = normalizeTitle(v.title, 160);
  if (!title) throw new FieldError("title", "Geef de mijlpaal een naam");
  if (v.phaseId && !(await db.projectPhase.findFirst({ where: { id: v.phaseId, projectId } }))) throw new FieldError("phaseId", "Deze fase hoort niet bij het project");
  await db.$transaction(async (tx) => {
    if (v.id) {
      const n = await tx.projectMilestone.updateMany({ where: { id: v.id, projectId }, data: { title, dueDate: v.dueDate, phaseId: v.phaseId } });
      if (!n.count) throw new UserFacingError("Deze mijlpaal bestaat niet meer.");
    } else {
      await tx.projectMilestone.create({ data: { projectId, title, dueDate: v.dueDate, phaseId: v.phaseId } });
      await logProject(tx, projectId, actor, "milestone", `Mijlpaal ${title} toegevoegd`);
    }
  });
}

export async function toggleMilestone(actor: CurrentUser, projectId: string, id: string) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const m = await db.projectMilestone.findFirst({ where: { id, projectId } });
  if (!m) throw new UserFacingError("Deze mijlpaal bestaat niet meer.");
  await db.$transaction(async (tx) => {
    await tx.projectMilestone.update({ where: { id }, data: { completedAt: m.completedAt ? null : new Date() } });
    await logProject(tx, projectId, actor, "milestone", m.completedAt ? `Mijlpaal ${m.title} heropend` : `Mijlpaal ${m.title} behaald`);
  });
}

export async function deleteMilestone(actor: CurrentUser, projectId: string, id: string) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const m = await db.projectMilestone.findFirst({ where: { id, projectId } });
  if (!m) throw new UserFacingError("Deze mijlpaal bestaat niet meer.");
  await db.$transaction(async (tx) => {
    await tx.projectMilestone.delete({ where: { id } });
    await logProject(tx, projectId, actor, "milestone", `Mijlpaal ${m.title} verwijderd`);
  });
}

// ───────────────────────── Opleveringen ─────────────────────────

const deliverableSchema = z.object({
  title: z.string().trim().min(1, "Geef de oplevering een naam").max(160),
  description: optText(2000),
  url: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    try { const u = new URL(/^[a-z]+:\/\//i.test(v) ? v : `https://${v}`); if (u.protocol === "https:" || u.protocol === "http:") return u.toString(); } catch { /* */ }
    ctx.addIssue({ code: "custom", message: "Ongeldige link (alleen http/https)" }); return z.NEVER;
  }),
  dueDate: optDate,
  phaseId: z.string().trim().transform((v) => v || null),
});
export const parseDeliverable = (fd: FormData) => deliverableSchema.safeParse(Object.fromEntries(fd));

export async function saveDeliverable(actor: CurrentUser, projectId: string, id: string | null, v: z.infer<typeof deliverableSchema>) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  if (v.phaseId && !(await db.projectPhase.findFirst({ where: { id: v.phaseId, projectId } }))) throw new FieldError("phaseId", "Deze fase hoort niet bij het project");
  await db.$transaction(async (tx) => {
    if (id) {
      const n = await tx.projectDeliverable.updateMany({ where: { id, projectId }, data: v });
      if (!n.count) throw new UserFacingError("Deze oplevering bestaat niet meer.");
    } else {
      await tx.projectDeliverable.create({ data: { ...v, projectId } });
      await logProject(tx, projectId, actor, "deliverable", `Oplevering ${v.title} toegevoegd`);
    }
  });
}

/**
 * Status van een oplevering. Revisie vereist feedback en telt mee; akkoord legt de datum vast.
 * Akkoord en revisie worden aan de projectleider gemeld.
 */
export async function setDeliverableStatus(actor: CurrentUser, projectId: string, id: string, status: DeliverableStatusKey, feedback: string) {
  const p = await findProjectFor(actor, projectId, "projecten.bewerken");
  if (!DELIVERABLE_STATUS_KEYS.includes(status)) throw new UserFacingError("Onbekende status.");
  const d = await db.projectDeliverable.findFirst({ where: { id, projectId } });
  if (!d) throw new UserFacingError("Deze oplevering bestaat niet meer.");
  const fb = feedback.trim().slice(0, 2000);
  if (status === "REVISION" && fb.length < 3) throw new FieldError("feedback", "Beschrijf wat er aangepast moet worden");
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.projectDeliverable.update({
      where: { id },
      data: {
        status,
        ...(status === "REVISION" ? { revisionCount: { increment: 1 }, feedback: fb } : fb ? { feedback: fb } : {}),
        ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        ...(status === "APPROVED" ? { approvedAt: new Date() } : status !== d.status ? { approvedAt: null } : {}),
      },
    });
    const extra = status === "REVISION" ? ` (revisie ${d.revisionCount + 1}): ${fb}` : "";
    await logProject(tx, projectId, actor, "deliverable", `Oplevering ${d.title}: ${DELIVERABLE_STATUS[status].label}${extra}`);
    if ((status === "REVISION" || status === "APPROVED") && p.leadId) {
      sent.push(...await notify([{ userId: p.leadId, type: "project.delivery", title: `${d.title}: ${DELIVERABLE_STATUS[status].label.toLowerCase()}`, body: `${label(p)}${status === "REVISION" ? ` – ${fb}` : ""}`, href: link(p), actorId: actor.id }], tx));
    }
  });
  await emailNotifications(sent);
}

export async function deleteDeliverable(actor: CurrentUser, projectId: string, id: string) {
  await findProjectFor(actor, projectId, "projecten.bewerken");
  const d = await db.projectDeliverable.findFirst({ where: { id, projectId } });
  if (!d) throw new UserFacingError("Deze oplevering bestaat niet meer.");
  await db.$transaction(async (tx) => {
    await tx.projectDeliverable.delete({ where: { id } });
    await logProject(tx, projectId, actor, "deliverable", `Oplevering ${d.title} verwijderd`);
  });
}

// ───────────────────────── Team (samenwerking tussen vakgebieden) ─────────────────────────

export async function saveProjectMember(actor: CurrentUser, projectId: string, v: { userId: string; disciplineIds: string[]; role: string | null }) {
  const p = await findProjectFor(actor, projectId, "projecten.toewijzen");
  const user = await db.user.findFirst({ where: { id: v.userId, status: { not: "DEACTIVATED" } }, select: { id: true, name: true } });
  if (!user) throw new UserFacingError("Deze medewerker bestaat niet (meer).");
  const ids = [...new Set(v.disciplineIds)];
  const disciplines = ids.length ? await db.discipline.findMany({ where: { id: { in: ids } }, orderBy: [{ sortOrder: "asc" }] }) : [];
  if (disciplines.length !== ids.length) throw new UserFacingError("Een gekozen vakgebied bestaat niet (meer).");
  if (!disciplines.length && !v.role) throw new FieldError("role", "Kies minstens één vakgebied of vul een rol in");
  const existing = await db.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: user.id } } });
  const what = [...disciplines.map((d) => d.name), ...(v.role ? [v.role] : [])].join(", ");
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.projectMember.upsert({ where: { projectId_userId: { projectId, userId: user.id } }, create: { projectId, userId: user.id, role: v.role }, update: { role: v.role } });
    await tx.projectMemberDiscipline.deleteMany({ where: { projectId, userId: user.id } });
    if (ids.length) await tx.projectMemberDiscipline.createMany({ data: ids.map((disciplineId) => ({ projectId, userId: user.id, disciplineId })) });
    await logProject(tx, projectId, actor, existing ? "member.updated" : "member.added", `${user.name} ${existing ? "doet nu" : "toegevoegd aan het team:"} ${what}`);
    if (!existing) sent.push(...await notify([{ userId: user.id, type: "project.member", title: `Je bent toegevoegd aan project ${p.name}`, body: what, href: link(p), actorId: actor.id }], tx));
  });
  await emailNotifications(sent);
  return user;
}

export async function removeProjectMember(actor: CurrentUser, projectId: string, userId: string) {
  await findProjectFor(actor, projectId, "projecten.toewijzen");
  const m = await db.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, include: { user: { select: { name: true } } } });
  if (!m) throw new UserFacingError("Deze medewerker staat niet (meer) in het team.");
  await db.$transaction(async (tx) => {
    await tx.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    await logProject(tx, projectId, actor, "member.removed", `${m.user.name} uit het team gehaald`);
  });
  return m.user;
}

// ───────────────────────── Templates ─────────────────────────

const templateSchema = z.object({
  name: z.string().trim().min(1, "Geef de template een naam").max(80),
  projectType: z.string().trim().min(1, "Vul een projecttype in").max(60),
  description: optText(500),
  phases: z.array(z.object({ name: z.string().trim().min(1).max(80), tasks: z.array(z.string().trim().min(1).max(200)).max(30) })).min(1, "Voeg minstens één fase toe").max(20),
});
export type TemplateInput = z.infer<typeof templateSchema>;

/** Fases uit tekst: één fase per regel; taken met "- " eronder. */
export function parsePhasesText(text: string): TemplateInput["phases"] {
  const out: TemplateInput["phases"] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-*•]\s*/.test(line)) {
      const t = line.replace(/^[-*•]\s*/, "");
      if (t && out.length) out[out.length - 1].tasks.push(t);
    } else out.push({ name: line, tasks: [] });
  }
  return out;
}
export function phasesToText(phases: { name: string; taskTitles: string[] }[]) {
  return phases.map((p) => [p.name, ...p.taskTitles.map((t) => `- ${t}`)].join("\n")).join("\n");
}

export async function saveTemplate(actor: CurrentUser, id: string | null, raw: { name: string; projectType: string; description: string; phasesText: string; isActive: boolean }) {
  if (!canManageTemplates(actor)) throw new ForbiddenError();
  const parsed = templateSchema.safeParse({ ...raw, phases: parsePhasesText(raw.phasesText) });
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    throw new FieldError(i.path[0] === "phases" ? "phasesText" : String(i.path[0]), i.message);
  }
  const v = parsed.data;
  const dup = await db.projectTemplate.findFirst({ where: { name: { equals: v.name, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (dup) throw new FieldError("name", "Er bestaat al een template met deze naam");
  await db.$transaction(async (tx) => {
    const data = { name: v.name, projectType: v.projectType, description: v.description, isActive: raw.isActive };
    const t = id ? await tx.projectTemplate.update({ where: { id }, data }) : await tx.projectTemplate.create({ data: { ...data, sortOrder: 1000 } });
    // Bestaande projecten houden hun eigen fases; de template geldt alleen voor nieuwe projecten.
    await tx.projectTemplatePhase.deleteMany({ where: { templateId: t.id } });
    await tx.projectTemplatePhase.createMany({ data: v.phases.map((p, i) => ({ templateId: t.id, name: p.name, sortOrder: i, taskTitles: p.tasks })) });
    await writeAudit({ action: id ? "project.template.update" : "project.template.create", entityType: "project_template", entityId: t.id, actor, summary: `Projecttemplate ${t.name} ${id ? "bijgewerkt" : "aangemaakt"}` }, tx);
  });
}

export async function deleteTemplate(actor: CurrentUser, id: string) {
  if (!canManageTemplates(actor)) throw new ForbiddenError();
  const t = await db.projectTemplate.findUnique({ where: { id } });
  if (!t) throw new UserFacingError("Deze template bestaat niet meer.");
  await db.projectTemplate.delete({ where: { id } }); // projecten houden hun fases (template_id wordt leeg)
  await writeAudit({ action: "project.template.delete", entityType: "project_template", entityId: id, actor, summary: `Projecttemplate ${t.name} verwijderd` });
}

// ───────────────────────── Opties ─────────────────────────

export async function projectFormOptions(u: CurrentUser) {
  const [people, clientWhere, templates] = await Promise.all([
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    clientScopeWhere(u, "klanten.bekijken"),
    db.projectTemplate.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { phases: { orderBy: { sortOrder: "asc" }, select: { name: true } } } }),
  ]);
  const clients = clientWhere ? await db.client.findMany({ where: { AND: [{ deletedAt: null }, clientWhere] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  return {
    people: people.map((p) => ({ value: p.id, label: p.name })),
    clients: clients.map((c) => ({ value: c.id, label: c.name })),
    templates: templates.map((t) => ({ value: t.id, label: t.name, projectType: t.projectType, phases: t.phases.map((p) => p.name) })),
    canAssign: canAssignProjects(u), canBudget: canEditBudget(u), meId: u.id,
  };
}
export type ProjectFormOptions = Awaited<ReturnType<typeof projectFormOptions>>;
