import "server-only";
import { notFound } from "next/navigation";
import { Prisma, type ReportStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatDateLong } from "@/lib/format";
import { type Permission } from "@/lib/permissions";
import { emailSchema } from "@/server/auth/policy";
import { todayAmsterdam } from "@/lib/tasks";
import { projectProgress } from "@/lib/projects";
import {
  REPORT_STATUS, REPORT_TYPES, WORK_STATUSES, addDays, blockNeedsInput, blocksFromTemplate, blocksSchema, isLocked, isoDay, nextPeriod,
  periodBounds, periodLabel, reportCode, reportTypeLabel, stripForTemplate, type Block, type ReportFrequencyKey, type ReportStatusKey,
} from "@/lib/reports";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { newToken } from "@/server/auth/crypto";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { projectScopeWhere } from "@/server/projects";
import { fixedUrl, mailConfigured, sendMail } from "@/server/mail";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";
import { objectSize, presignDownload, presignUpload, storageMode } from "@/server/storage";

const link = (id: string) => `/rapportages/${id}`;
const blockId = () => newToken(6);
const typeEnum = z.enum(Object.keys(REPORT_TYPES) as [keyof typeof REPORT_TYPES, ...(keyof typeof REPORT_TYPES)[]]);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ongeldige datum");
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const asBlocks = (v: Prisma.JsonValue): Block[] => {
  const r = blocksSchema.safeParse(v);
  return r.success ? r.data : [];
};

// ───────────────────────── Bereik ─────────────────────────

/** Wie mag een rapportage zien: alles, of eigen/toegewezen rapportages en rapportages van klanten en projecten binnen je bereik. */
export async function reportScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.ReportWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.ReportWhereInput[] = [
    { ownerId: u.id }, { reviewerId: u.id }, { createdById: u.id },
    { blocks: { array_contains: [{ assigneeId: u.id }] } }, // input gevraagd van deze persoon
  ];
  if (s === "eigen") return { OR: own };
  const [cw, pw] = await Promise.all([clientScopeWhere(u, "klanten.bekijken"), projectScopeWhere(u, "projecten.bekijken")]);
  return { OR: [...own, ...(cw ? [{ client: { AND: [{ deletedAt: null }, cw] } }] : []), ...(pw ? [{ project: { AND: [{ deletedAt: null }, pw] } }] : [])] };
}

export async function findReportFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await reportScopeWhere(u, p);
  const r = where ? await db.report.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!r) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return r;
}

async function log(tx: Prisma.TransactionClient, reportId: string, actor: { id: string; name: string } | null, summary: string) {
  await tx.reportEvent.create({ data: { reportId, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}

async function assertClientInScope(u: CurrentUser, clientId: string) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const c = cw ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, cw] }, select: { id: true, name: true } }) : null;
  if (!c) throw new UserFacingError("Kies een klant binnen je bereik.");
  return c;
}
async function assertProjectOfClient(projectId: string | null | undefined, clientId: string) {
  if (!projectId) return null;
  const p = await db.project.findFirst({ where: { id: projectId, clientId, deletedAt: null }, select: { id: true } });
  if (!p) throw new UserFacingError("Het project hoort niet bij deze klant.");
  return p.id;
}
async function assertStaff(ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter(Boolean) as string[])];
  if (!list.length) return;
  const n = await db.user.count({ where: { id: { in: list }, status: { in: ["ACTIVE", "INVITED", "PREPARED"] } } });
  if (n !== list.length) throw new UserFacingError("Kies een bestaande collega.");
}

// ───────────────────────── Aanmaken en bewerken ─────────────────────────

export const reportSchema = z.object({
  title: z.string().trim().min(2, "Geef de rapportage een titel").max(160),
  type: typeEnum,
  clientId: z.string().min(1, "Kies een klant"),
  projectId: z.string().nullable().optional(),
  templateId: z.string().nullable().optional(),
  periodStart: dateStr, periodEnd: dateStr,
  ownerId: z.string().nullable().optional(),
  reviewerId: z.string().nullable().optional(),
  dueDate: dateStr.nullable().optional(),
}).refine((v) => v.periodEnd >= v.periodStart, { path: ["periodEnd"], message: "Het einde ligt voor het begin" });
export type ReportInput = z.infer<typeof reportSchema>;

export async function createReport(actor: CurrentUser, v: ReportInput) {
  await assertClientInScope(actor, v.clientId);
  const projectId = await assertProjectOfClient(v.projectId, v.clientId);
  await assertStaff([v.ownerId, v.reviewerId]);
  let blocks: Block[] = [];
  if (v.templateId) {
    const t = await db.reportTemplate.findFirst({ where: { id: v.templateId, isActive: true } });
    if (!t) throw new UserFacingError("Dit sjabloon bestaat niet (meer).");
    blocks = blocksFromTemplate(asBlocks(t.blocks), blockId);
  } else blocks = blocksFromTemplate([{ type: "cover" }], blockId);
  const r = await db.$transaction(async (tx) => {
    const r = await tx.report.create({
      data: {
        title: v.title, type: v.type, clientId: v.clientId, projectId, templateId: v.templateId ?? null,
        periodStart: day(v.periodStart), periodEnd: day(v.periodEnd), ownerId: v.ownerId ?? actor.id, reviewerId: v.reviewerId ?? null,
        dueDate: v.dueDate ? day(v.dueDate) : null, createdById: actor.id, blocks: blocks as Prisma.InputJsonValue,
      },
    });
    await log(tx, r.id, actor, "Rapportage aangemaakt");
    await writeAudit({ action: "report.create", entityType: "report", entityId: r.id, actor, summary: `Rapportage ${reportCode(r.number)} aangemaakt: ${r.title}` }, tx);
    return r;
  });
  if (r.ownerId && r.ownerId !== actor.id) {
    await emailNotifications(await notify([{ userId: r.ownerId, type: "report.status", title: `Rapportage ${r.title} aan jou toegewezen`, href: link(r.id), actorId: actor.id }]));
  }
  return r;
}

export const metaSchema = z.object({
  title: z.string().trim().min(2, "Geef de rapportage een titel").max(160),
  type: typeEnum,
  projectId: z.string().nullable().optional(),
  periodStart: dateStr, periodEnd: dateStr,
  ownerId: z.string().nullable().optional(),
  reviewerId: z.string().nullable().optional(),
  dueDate: dateStr.nullable().optional(),
}).refine((v) => v.periodEnd >= v.periodStart, { path: ["periodEnd"], message: "Het einde ligt voor het begin" });

export async function updateReportMeta(actor: CurrentUser, id: string, v: z.infer<typeof metaSchema>) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (isLocked(r.status)) throw new UserFacingError("Deze rapportage is goedgekeurd. Heropen hem om hem te wijzigen.");
  const projectId = await assertProjectOfClient(v.projectId, r.clientId);
  await assertStaff([v.ownerId, v.reviewerId]);
  await db.$transaction(async (tx) => {
    await tx.report.update({
      where: { id },
      data: { title: v.title, type: v.type, projectId, periodStart: day(v.periodStart), periodEnd: day(v.periodEnd), ownerId: v.ownerId ?? null, reviewerId: v.reviewerId ?? null, dueDate: v.dueDate ? day(v.dueDate) : null },
    });
    await log(tx, id, actor, "Gegevens bijgewerkt");
  });
}

/** Blokken opslaan (volgorde, inhoud, verborgen, gevraagde input). Nieuwe input-aanvragen krijgen een melding. */
export async function saveBlocks(actor: CurrentUser, id: string, raw: unknown) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (isLocked(r.status)) throw new UserFacingError("Deze rapportage is goedgekeurd. Heropen hem om hem te wijzigen.");
  const parsed = blocksSchema.safeParse(raw);
  if (!parsed.success) throw new UserFacingError("De inhoud kon niet worden opgeslagen: een van de blokken is ongeldig.");
  const blocks = parsed.data;
  if (new Set(blocks.map((b) => b.id)).size !== blocks.length) throw new UserFacingError("Dubbele blokken gevonden. Vernieuw de pagina en probeer het opnieuw.");
  await assertStaff(blocks.map((b) => b.assigneeId));
  // Afbeeldingen moeten bij deze rapportage horen
  const fileIds = blocks.flatMap((b) => (b.type === "image" && b.data.fileId ? [b.data.fileId] : []));
  if (fileIds.length) {
    const n = await db.storedFile.count({ where: { id: { in: fileIds }, reportId: id, uploadedAt: { not: null }, deletedAt: null } });
    if (n !== new Set(fileIds).size) throw new UserFacingError("Een afbeelding hoort niet bij deze rapportage.");
  }
  const before = new Set(asBlocks(r.blocks).flatMap((b) => (b.assigneeId ? [`${b.id}|${b.assigneeId}`] : [])));
  const asked = blocks.filter((b) => b.assigneeId && !before.has(`${b.id}|${b.assigneeId}`));
  await db.report.update({ where: { id }, data: { blocks: blocks as Prisma.InputJsonValue } });
  if (asked.length) {
    const byUser = new Map<string, string[]>();
    for (const b of asked) byUser.set(b.assigneeId!, [...(byUser.get(b.assigneeId!) ?? []), b.title || "een blok"]);
    await db.$transaction(async (tx) => {
      for (const [uid, titles] of byUser) {
        const u = await tx.user.findUnique({ where: { id: uid }, select: { name: true } });
        await log(tx, id, actor, `Input gevraagd van ${u?.name ?? "collega"}: ${titles.join(", ")}`);
      }
    });
    await emailNotifications(await notify([...byUser].map(([userId, titles]) => ({
      userId, type: "report.input" as const, title: `Input gevraagd voor ${r.title}`, body: titles.join(", "), href: link(id), actorId: actor.id,
    }))));
  }
  return { savedAt: new Date().toISOString() };
}

// ───────────────────────── Status, goedkeuren, delen ─────────────────────────

const statusNotes: Partial<Record<ReportStatusKey, string>> = {
  AWAITING_INPUT: "Wacht op input", IN_REVIEW: "Ter controle", PREPARING: "In voorbereiding", CONCEPT: "Terug naar concept",
};

export async function setReportStatus(actor: CurrentUser, id: string, status: ReportStatusKey) {
  if (!WORK_STATUSES.includes(status)) throw new UserFacingError("Deze status zet je met de knoppen Goedkeuren, Delen of Archiveren.");
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (isLocked(r.status)) throw new UserFacingError("Heropen de rapportage eerst.");
  if (r.status === status) return;
  await db.$transaction(async (tx) => {
    await tx.report.update({ where: { id }, data: { status } });
    await log(tx, id, actor, `Status: ${REPORT_STATUS[status].label}`);
  });
  const blocks = asBlocks(r.blocks);
  const list: NewNotification[] = [];
  if (status === "IN_REVIEW" && r.reviewerId) list.push({ userId: r.reviewerId, type: "report.review", title: `${r.title} staat ter controle`, href: link(id), actorId: actor.id });
  if (status === "AWAITING_INPUT") {
    for (const uid of new Set(blocks.filter((b) => b.assigneeId && blockNeedsInput(b)).map((b) => b.assigneeId!))) {
      list.push({ userId: uid, type: "report.input", title: `Input gevraagd voor ${r.title}`, href: link(id), actorId: actor.id, dedupeKey: null });
    }
  }
  if (r.ownerId && status !== "IN_REVIEW") list.push({ userId: r.ownerId, type: "report.status", title: `${r.title}: ${statusNotes[status] ?? REPORT_STATUS[status].label}`, href: link(id), actorId: actor.id });
  await emailNotifications(await notify(list));
}

/** Momentopname voor gedeelde links en PDF (§18.8: goedgekeurde versie blijft bewaard). */
export type ReportContent = {
  code: string; title: string; type: string; typeLabel: string; client: { id: string; name: string; hasLogo: boolean };
  period: { start: string; end: string; label: string }; blocks: Block[]; approvedAt: string | null; approvedBy: string | null; version: number;
};
async function snapshot(id: string, version: number, approvedBy: string | null, approvedAt: Date | null): Promise<ReportContent> {
  const r = await db.report.findUniqueOrThrow({ where: { id }, include: { client: { select: { id: true, name: true, logoUpdatedAt: true } } } });
  return {
    code: reportCode(r.number), title: r.title, type: r.type, typeLabel: reportTypeLabel(r.type),
    client: { id: r.client.id, name: r.client.name, hasLogo: !!r.client.logoUpdatedAt },
    period: { start: isoDay(r.periodStart), end: isoDay(r.periodEnd), label: periodLabel(r.periodStart, r.periodEnd) },
    blocks: asBlocks(r.blocks).filter((b) => !b.hidden).map((b) => ({ ...b, assigneeId: null })),
    approvedAt: approvedAt?.toISOString() ?? null, approvedBy, version,
  };
}

export async function approveReport(actor: CurrentUser, id: string) {
  const r = await findReportFor(actor, id, "rapportages.goedkeuren");
  if (isLocked(r.status)) throw new UserFacingError("Deze rapportage is al goedgekeurd.");
  const visible = asBlocks(r.blocks).filter((b) => !b.hidden);
  if (!visible.some((b) => b.type !== "cover")) throw new UserFacingError("Voeg eerst inhoud toe voordat je goedkeurt.");
  const now = new Date();
  await db.$transaction(async (tx) => {
    const last = await tx.reportVersion.findFirst({ where: { reportId: id }, orderBy: { version: "desc" }, select: { version: true } });
    await tx.report.update({ where: { id }, data: { status: "APPROVED", approvedAt: now, approvedById: actor.id } });
    const version = (last?.version ?? 0) + 1;
    const content = await snapshot(id, version, actor.name, now);
    await tx.reportVersion.create({ data: { reportId: id, version, content: content as unknown as Prisma.InputJsonValue, createdById: actor.id } });
    await log(tx, id, actor, `Goedgekeurd (versie ${version})`);
    await writeAudit({ action: "report.approve", entityType: "report", entityId: id, actor, summary: `Rapportage ${reportCode(r.number)} goedgekeurd (versie ${version})` }, tx);
  });
  if (r.ownerId) await emailNotifications(await notify([{ userId: r.ownerId, type: "report.status", title: `${r.title} is goedgekeurd`, href: link(id), actorId: actor.id }]));
}

/** Terug naar In voorbereiding. Eerdere versies en gedeelde links blijven ongewijzigd bestaan. */
export async function reopenReport(actor: CurrentUser, id: string) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (!isLocked(r.status)) return;
  await db.$transaction(async (tx) => {
    await tx.report.update({ where: { id }, data: { status: "PREPARING", archivedAt: null } });
    await log(tx, id, actor, "Heropend voor wijzigingen (gedeelde versies blijven bewaard)");
  });
}

export async function archiveReport(actor: CurrentUser, id: string, archive: boolean) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (archive && r.status !== "APPROVED" && r.status !== "SHARED") throw new UserFacingError("Alleen goedgekeurde of gedeelde rapportages kun je archiveren.");
  if (!archive && r.status !== "ARCHIVED") return;
  const back: ReportStatus = r.sharedAt ? "SHARED" : "APPROVED";
  await db.$transaction(async (tx) => {
    await tx.report.update({ where: { id }, data: archive ? { status: "ARCHIVED", archivedAt: new Date() } : { status: back, archivedAt: null } });
    await log(tx, id, actor, archive ? "Gearchiveerd" : "Uit het archief gehaald");
  });
}

export const shareSchema = z.object({
  recipients: z.array(emailSchema).max(10).default([]),
  expiresDays: z.number().int().min(1).max(365).nullable().default(90),
  message: z.string().max(2000).optional(),
});

/** Beveiligde online link naar de laatst goedgekeurde versie; optioneel per e-mail. */
export async function shareReport(actor: CurrentUser, id: string, v: z.infer<typeof shareSchema>) {
  const r = await findReportFor(actor, id, "rapportages.publiceren");
  if (r.status !== "APPROVED" && r.status !== "SHARED" && r.status !== "ARCHIVED") throw new UserFacingError("Een rapportage moet eerst worden goedgekeurd voordat je hem deelt.");
  const version = await db.reportVersion.findFirst({ where: { reportId: id }, orderBy: { version: "desc" } });
  if (!version) throw new UserFacingError("Er is nog geen goedgekeurde versie.");
  const token = newToken(24);
  const expiresAt = v.expiresDays ? addDays(new Date(), v.expiresDays) : null;
  const share = await db.$transaction(async (tx) => {
    const s = await tx.reportShare.create({ data: { reportId: id, versionId: version.id, token, recipients: v.recipients, expiresAt, createdById: actor.id, createdByName: actor.name } });
    if (r.status !== "ARCHIVED") await tx.report.update({ where: { id }, data: { status: "SHARED", sharedAt: r.sharedAt ?? new Date() } });
    await log(tx, id, actor, `Gedeeld (versie ${version.version})${v.recipients.length ? ` met ${v.recipients.join(", ")}` : " via link"}${expiresAt ? `, geldig tot ${formatDateLong(expiresAt)}` : ""}`);
    await writeAudit({ action: "report.share", entityType: "report", entityId: id, actor, summary: `Rapportage ${reportCode(r.number)} gedeeld${v.recipients.length ? ` met ${v.recipients.join(", ")}` : ""}` }, tx);
    return s;
  });
  const url = fixedUrl(`/r/${token}`);
  let mailed = 0;
  if (v.recipients.length && mailConfigured()) {
    const client = await db.client.findUnique({ where: { id: r.clientId }, select: { name: true } });
    for (const to of v.recipients) {
      const res = await sendMail(to, `Rapportage ${periodLabel(r.periodStart, r.periodEnd)}: ${r.title}`,
        `${v.message ? `${v.message}\n\n` : `Beste ${client?.name ?? ""},\n\n`}De rapportage "${r.title}" staat voor je klaar:\n${url}\n\nDaar kun je hem ook als PDF downloaden.${expiresAt ? `\nDe link is geldig tot ${formatDateLong(expiresAt)}.` : ""}\n\nMet vriendelijke groet,\n${actor.name}\nDe Leo Media`);
      if (res.sent) mailed++;
    }
  }
  return { url, mailed, shareId: share.id };
}

export async function revokeShare(actor: CurrentUser, shareId: string) {
  const s = await db.reportShare.findUnique({ where: { id: shareId } });
  if (!s) throw new ForbiddenError();
  await findReportFor(actor, s.reportId, "rapportages.publiceren");
  if (s.revokedAt) return;
  await db.$transaction(async (tx) => {
    await tx.reportShare.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
    await log(tx, s.reportId, actor, "Gedeelde link ingetrokken");
  });
}

export async function deleteReport(actor: CurrentUser, id: string) {
  const r = await findReportFor(actor, id, "rapportages.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.report.update({ where: { id }, data: { deletedAt: new Date() } });
    await tx.reportShare.updateMany({ where: { reportId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await log(tx, id, actor, "Naar de prullenbak (gedeelde links ingetrokken)");
    await writeAudit({ action: "report.delete", entityType: "report", entityId: id, actor, summary: `Rapportage ${reportCode(r.number)} naar de prullenbak: ${r.title}` }, tx);
  });
}

// ───────────────────────── CRM-gegevens (§18.4) ─────────────────────────

/**
 * Gegevens uit de Workspace in een blok zetten, met bron, periode en tijdstip:
 * - Uitgevoerde werkzaamheden: afgeronde taken en geboekte uren (per soort werk) van deze klant in de periode.
 * - KPI-kaarten: uren, afgeronde taken en (bij een project) projectvoortgang, met de vorige periode ter vergelijking.
 * - Doelstelling: projectvoortgang (alleen bij een gekoppeld project).
 */
export async function fillFromWorkspace(actor: CurrentUser, id: string, targetBlockId: string) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (isLocked(r.status)) throw new UserFacingError("Heropen de rapportage eerst.");
  const blocks = asBlocks(r.blocks);
  const i = blocks.findIndex((b) => b.id === targetBlockId);
  if (i < 0) throw new UserFacingError("Dit blok bestaat niet meer. Vernieuw de pagina.");
  const b = blocks[i];
  const start = r.periodStart, endExcl = addDays(r.periodEnd, 1);
  const source = { label: "De Leo Media Workspace (taken en uren)", period: periodLabel(r.periodStart, r.periodEnd), fetchedAt: new Date().toISOString() };
  const scope = { clientId: r.clientId, ...(r.projectId ? { projectId: r.projectId } : {}) };

  const hoursIn = async (from: Date, to: Date) => {
    const rows = await db.timeEntry.groupBy({ by: ["workType"], where: { ...scope, date: { gte: from, lt: to }, status: { not: "REJECTED" } }, _sum: { minutes: true } });
    return rows.map((x) => ({ label: x.workType || "Overig", minutes: x._sum.minutes ?? 0 })).filter((x) => x.minutes > 0).sort((a, c) => c.minutes - a.minutes);
  };
  const tasksIn = (from: Date, to: Date) => db.task.findMany({
    where: { ...scope, deletedAt: null, status: { in: ["DONE", "APPROVED"] }, completedAt: { gte: from, lt: to } },
    orderBy: { completedAt: "asc" }, take: 200, select: { title: true, completedAt: true, assignee: { select: { name: true } } },
  });

  if (b.type === "work") {
    const [tasks, hours] = await Promise.all([tasksIn(start, endExcl), hoursIn(start, endExcl)]);
    blocks[i] = { ...b, source, data: { ...b.data, tasks: tasks.map((t) => ({ title: t.title, date: isoDay(t.completedAt!), by: t.assignee?.name ?? null })), hours } };
  } else if (b.type === "kpis") {
    const span = endExcl.getTime() - start.getTime();
    const prevStart = new Date(start.getTime() - span);
    const [h, hp, t, tp] = await Promise.all([hoursIn(start, endExcl), hoursIn(prevStart, start), tasksIn(start, endExcl), tasksIn(prevStart, start)]);
    const sum = (x: { minutes: number }[]) => Math.round((x.reduce((s, y) => s + y.minutes, 0) / 60) * 10) / 10;
    type Kpi = Extract<Block, { type: "kpis" }>["data"]["items"][number];
    const items: Kpi[] = [
      { label: "Uren besteed", value: sum(h), previous: sum(hp), target: null, unit: "" },
      { label: "Taken afgerond", value: t.length, previous: tp.length, target: null, unit: "" },
    ];
    if (r.projectId) {
      const p = await db.project.findUnique({ where: { id: r.projectId }, include: { tasks: { where: { deletedAt: null }, select: { status: true } }, phases: { select: { status: true } } } });
      if (p) items.push({ label: "Projectvoortgang", value: projectProgress(p.tasks, p.phases), previous: null, target: 100, unit: "%" });
    }
    blocks[i] = { ...b, source: { ...source, period: `${source.period} (vergeleken met de periode ervoor)` }, data: { items } };
  } else if (b.type === "goal") {
    if (!r.projectId) throw new UserFacingError("Koppel eerst een project aan de rapportage om de projectvoortgang op te halen.");
    const p = await db.project.findUnique({ where: { id: r.projectId }, include: { tasks: { where: { deletedAt: null }, select: { status: true } }, phases: { select: { status: true } } } });
    if (!p) throw new UserFacingError("Het project bestaat niet meer.");
    blocks[i] = { ...b, source: { label: "De Leo Media Workspace (projectvoortgang)", period: "Stand op dit moment", fetchedAt: source.fetchedAt }, data: { label: p.name, current: projectProgress(p.tasks, p.phases), target: 100, unit: "%" } };
  } else {
    throw new UserFacingError("Voor dit soort blok zijn geen Workspace-gegevens beschikbaar.");
  }
  await db.report.update({ where: { id }, data: { blocks: blocks as Prisma.InputJsonValue } });
  return blocks[i];
}

// ───────────────────────── Afbeeldingen ─────────────────────────

export const MAX_REPORT_IMAGE = 8 * 1024 ** 2;
export const imageSchema = z.object({
  name: z.string().min(1).max(255),
  size: z.number().int().positive().max(MAX_REPORT_IMAGE, "Maximaal 8 MB per afbeelding"),
  type: z.enum(["image/png", "image/jpeg"], { message: "Alleen PNG of JPG (die werken ook in de PDF)" }),
});
const safeName = (n: string) => n.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "afbeelding";

export async function startReportImage(actor: CurrentUser, id: string, f: z.infer<typeof imageSchema>) {
  const r = await findReportFor(actor, id, "rapportages.bewerken");
  if (isLocked(r.status)) throw new UserFacingError("Heropen de rapportage eerst.");
  if (storageMode() === "none") throw new UserFacingError("De bestandsopslag is nog niet ingesteld (S3/R2). Afbeeldingen kunnen pas daarna.");
  const name = safeName(f.name);
  const file = await db.storedFile.create({ data: { storageKey: `r/${id}/${newToken(9)}/${name}`, name, size: BigInt(f.size), contentType: f.type, uploadedById: actor.id, uploadedByLabel: actor.name, reportId: id } });
  return { fileId: file.id, url: (await presignUpload(file.storageKey, f.size)).url };
}
export async function finishReportImage(actor: CurrentUser, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.reportId || f.uploadedById !== actor.id) throw new ForbiddenError();
  await findReportFor(actor, f.reportId, "rapportages.bewerken");
  const size = await objectSize(f.storageKey);
  if (size === null || size !== Number(f.size)) throw new UserFacingError(`${f.name} is niet (volledig) geüpload. Probeer het opnieuw.`);
  await db.storedFile.update({ where: { id: fileId }, data: { uploadedAt: new Date() } });
}
/** Korte, ondertekende link naar een afbeelding van een rapportage (na rechtencontrole of geldige deellink). */
export async function reportImageUrl(reportId: string, fileId: string) {
  const f = await db.storedFile.findFirst({ where: { id: fileId, reportId, uploadedAt: { not: null }, deletedAt: null } });
  if (!f || storageMode() === "none") return null;
  return presignDownload(f.storageKey, f.name, f.contentType, 600);
}

// ───────────────────────── Overzichten ─────────────────────────

export async function listReports(u: CurrentUser, f: { q?: string; status?: string; type?: string; clientId?: string; year?: number; mine?: boolean } = {}) {
  const where = await reportScopeWhere(u, "rapportages.bekijken");
  if (!where) return [];
  const and: Prisma.ReportWhereInput[] = [{ deletedAt: null }, where];
  if (f.status === "open") and.push({ status: { in: WORK_STATUSES } });
  else if (f.status && f.status in REPORT_STATUS) and.push({ status: f.status as ReportStatus });
  else if (f.status !== "alle") and.push({ status: { not: "ARCHIVED" } });
  if (f.type && f.type in REPORT_TYPES) and.push({ type: f.type });
  if (f.clientId) and.push({ clientId: f.clientId });
  if (f.year) and.push({ periodStart: { gte: new Date(Date.UTC(f.year, 0, 1)), lt: new Date(Date.UTC(f.year + 1, 0, 1)) } });
  if (f.mine) and.push({ OR: [{ ownerId: u.id }, { reviewerId: u.id }, { blocks: { array_contains: [{ assigneeId: u.id }] } }] });
  if (f.q?.trim()) {
    const q = f.q.trim();
    const n = Number(q.replace(/^r-?/i, ""));
    and.push({ OR: [{ title: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : [])] });
  }
  const rows = await db.report.findMany({
    where: { AND: and }, orderBy: [{ periodStart: "desc" }, { number: "desc" }], take: 300,
    include: { client: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } }, _count: { select: { shares: true } } },
  });
  const today = todayAmsterdam();
  return rows.map((r) => {
    const blocks = asBlocks(r.blocks);
    return {
      id: r.id, code: reportCode(r.number), title: r.title, type: r.type, status: r.status as ReportStatusKey,
      client: r.client, owner: r.owner, reviewer: r.reviewer,
      period: periodLabel(r.periodStart, r.periodEnd), periodStart: isoDay(r.periodStart), dueDate: r.dueDate ? isoDay(r.dueDate) : null,
      late: !!r.dueDate && r.dueDate < today && WORK_STATUSES.includes(r.status as ReportStatusKey),
      missing: blocks.filter(blockNeedsInput).length, myInput: blocks.filter((b) => b.assigneeId === u.id && blockNeedsInput(b)).length,
      shares: r._count.shares, sharedAt: r.sharedAt?.toISOString() ?? null,
    };
  });
}
export type ReportRow = Awaited<ReturnType<typeof listReports>>[number];

export async function reportDetail(u: CurrentUser, id: string) {
  const base = await findReportFor(u, id, "rapportages.bekijken", "page");
  const r = await db.report.findUniqueOrThrow({
    where: { id: base.id },
    include: {
      client: { select: { id: true, name: true, logoUpdatedAt: true } }, project: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } }, template: { select: { id: true, name: true } },
      schedule: { select: { id: true, title: true } },
      events: { orderBy: { createdAt: "desc" }, take: 50 },
      versions: { orderBy: { version: "desc" }, select: { id: true, version: true, createdAt: true } },
      shares: { orderBy: { createdAt: "desc" }, include: { version: { select: { version: true } } } },
      files: { where: { uploadedAt: { not: null }, deletedAt: null }, select: { id: true, name: true } },
    },
  });
  const images: Record<string, string> = {};
  for (const f of r.files) { const url = await reportImageUrl(r.id, f.id); if (url) images[f.id] = url; }
  return {
    id: r.id, code: reportCode(r.number), title: r.title, type: r.type, status: r.status as ReportStatusKey,
    client: { id: r.client.id, name: r.client.name, hasLogo: !!r.client.logoUpdatedAt }, project: r.project, owner: r.owner, reviewer: r.reviewer,
    template: r.template, schedule: r.schedule,
    periodStart: isoDay(r.periodStart), periodEnd: isoDay(r.periodEnd), period: periodLabel(r.periodStart, r.periodEnd),
    dueDate: r.dueDate ? isoDay(r.dueDate) : null, blocks: asBlocks(r.blocks), images,
    approvedAt: r.approvedAt?.toISOString() ?? null, sharedAt: r.sharedAt?.toISOString() ?? null,
    events: r.events.map((e) => ({ id: e.id, summary: e.summary, by: e.actorLabel, at: e.createdAt.toISOString() })),
    versions: r.versions.map((v) => ({ id: v.id, version: v.version, at: v.createdAt.toISOString() })),
    shares: r.shares.map((s) => ({
      id: s.id, url: fixedUrl(`/r/${s.token}`), version: s.version.version, recipients: s.recipients, by: s.createdByName, at: s.createdAt.toISOString(),
      expiresAt: s.expiresAt?.toISOString() ?? null, revokedAt: s.revokedAt?.toISOString() ?? null,
      active: !s.revokedAt && (!s.expiresAt || s.expiresAt > new Date()), views: s.viewCount, lastViewedAt: s.lastViewedAt?.toISOString() ?? null, downloads: s.downloadCount,
    })),
    can: {
      edit: !isLocked(r.status as ReportStatusKey) && !!scopeFor(u, "rapportages.bewerken"),
      reopen: isLocked(r.status as ReportStatusKey) && !!scopeFor(u, "rapportages.bewerken"),
      approve: !isLocked(r.status as ReportStatusKey) && !!scopeFor(u, "rapportages.goedkeuren"),
      share: !!scopeFor(u, "rapportages.publiceren") && ["APPROVED", "SHARED", "ARCHIVED"].includes(r.status),
      revoke: !!scopeFor(u, "rapportages.publiceren"),
      delete: !!scopeFor(u, "rapportages.verwijderen"),
      saveTemplate: !!scopeFor(u, "instellingen.bewerken"),
      upload: storageMode() !== "none",
    },
  };
}
export type ReportDetail = Awaited<ReturnType<typeof reportDetail>>;

export async function reportFormOptions(u: CurrentUser) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const [clients, projects, staff, templates] = await Promise.all([
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.project.findMany({ where: { deletedAt: null, status: { notIn: ["CLOSED", "CANCELLED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true, clientId: true } }),
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.reportTemplate.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, type: true, description: true } }),
  ]);
  return { clients, projects, staff, templates };
}

// ───────────────────────── Sjablonen (§18.3) ─────────────────────────

export const templateSchema = z.object({
  name: z.string().trim().min(2, "Geef het sjabloon een naam").max(120),
  type: typeEnum,
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function listTemplates() {
  const rows = await db.reportTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { reports: true, schedules: { where: { deletedAt: null } } } } } });
  return rows.map((t) => ({ id: t.id, name: t.name, type: t.type, description: t.description, isActive: t.isActive, blocks: asBlocks(t.blocks), reports: t._count.reports, schedules: t._count.schedules }));
}
export async function createTemplate(actor: CurrentUser, v: z.infer<typeof templateSchema>, fromReportId?: string | null) {
  let blocks: Block[] = blocksFromTemplate([{ type: "cover" }], blockId);
  if (fromReportId) {
    const r = await findReportFor(actor, fromReportId, "rapportages.bekijken");
    blocks = stripForTemplate(asBlocks(r.blocks));
  }
  if (await db.reportTemplate.findUnique({ where: { name: v.name } })) throw new UserFacingError("Er bestaat al een sjabloon met deze naam.");
  const t = await db.reportTemplate.create({ data: { name: v.name, type: v.type, description: v.description ?? null, isActive: v.isActive, blocks: blocks as Prisma.InputJsonValue } });
  await writeAudit({ action: "report_template.create", entityType: "report_template", entityId: t.id, actor, summary: `Rapportagesjabloon aangemaakt: ${t.name}` });
  return t;
}
export async function updateTemplate(actor: CurrentUser, id: string, v: z.infer<typeof templateSchema>, rawBlocks?: unknown) {
  const t = await db.reportTemplate.findUnique({ where: { id } });
  if (!t) throw new UserFacingError("Dit sjabloon bestaat niet meer.");
  const dup = await db.reportTemplate.findFirst({ where: { name: v.name, id: { not: id } } });
  if (dup) throw new UserFacingError("Er bestaat al een sjabloon met deze naam.");
  let blocks: Block[] | undefined;
  if (rawBlocks !== undefined) {
    const p = blocksSchema.safeParse(rawBlocks);
    if (!p.success) throw new UserFacingError("Een van de blokken is ongeldig.");
    blocks = stripForTemplate(p.data.map((b) => (b.type === "image" ? { ...b, data: { ...b.data, fileId: null } } : b)));
  }
  await db.reportTemplate.update({ where: { id }, data: { name: v.name, type: v.type, description: v.description ?? null, isActive: v.isActive, ...(blocks ? { blocks: blocks as Prisma.InputJsonValue } : {}) } });
  await writeAudit({ action: "report_template.update", entityType: "report_template", entityId: id, actor, summary: `Rapportagesjabloon bijgewerkt: ${v.name}` });
}
export async function deleteTemplate(actor: CurrentUser, id: string) {
  const t = await db.reportTemplate.findUnique({ where: { id }, include: { _count: { select: { schedules: { where: { deletedAt: null } } } } } });
  if (!t) return;
  if (t._count.schedules) throw new UserFacingError("Dit sjabloon wordt gebruikt in de rapportageplanning. Zet het op inactief of pas de planning eerst aan.");
  await db.$transaction(async (tx) => {
    await tx.reportSchedule.deleteMany({ where: { templateId: id, deletedAt: { not: null } } });
    await tx.reportTemplate.delete({ where: { id } });
    await writeAudit({ action: "report_template.delete", entityType: "report_template", entityId: id, actor, summary: `Rapportagesjabloon verwijderd: ${t.name}` }, tx);
  });
}

// ───────────────────────── Planning (§18.10) ─────────────────────────

export const scheduleSchema = z.object({
  title: z.string().trim().min(2, "Geef de planning een titel").max(160),
  clientId: z.string().min(1, "Kies een klant"),
  templateId: z.string().min(1, "Kies een sjabloon"),
  frequency: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]),
  startDate: dateStr,
  dueDays: z.number().int().min(0).max(60),
  ownerId: z.string().nullable().optional(),
  reviewerId: z.string().nullable().optional(),
  active: z.boolean().default(true),
});

export async function saveSchedule(actor: CurrentUser, id: string | null, v: z.infer<typeof scheduleSchema>) {
  await assertClientInScope(actor, v.clientId);
  await assertStaff([v.ownerId, v.reviewerId]);
  if (!(await db.reportTemplate.findFirst({ where: { id: v.templateId } }))) throw new UserFacingError("Kies een bestaand sjabloon.");
  const start = periodBounds(v.frequency, day(v.startDate)).start;
  const data = { title: v.title, clientId: v.clientId, templateId: v.templateId, frequency: v.frequency, startDate: start, dueDays: v.dueDays, ownerId: v.ownerId ?? null, reviewerId: v.reviewerId ?? null, active: v.active };
  const s = id
    ? await db.reportSchedule.update({ where: { id, deletedAt: null }, data })
    : await db.reportSchedule.create({ data });
  await writeAudit({ action: id ? "report_schedule.update" : "report_schedule.create", entityType: "report_schedule", entityId: s.id, actor, summary: `Rapportageplanning ${id ? "bijgewerkt" : "aangemaakt"}: ${s.title}` });
  const created = s.active ? await runSchedule(s.id) : 0;
  return { id: s.id, created };
}
export async function deleteSchedule(actor: CurrentUser, id: string) {
  const s = await db.reportSchedule.findFirst({ where: { id, deletedAt: null } });
  if (!s) return;
  await db.reportSchedule.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
  await writeAudit({ action: "report_schedule.delete", entityType: "report_schedule", entityId: id, actor, summary: `Rapportageplanning gestopt: ${s.title}` });
}

/**
 * Rapportage aanmaken voor de laatst afgelopen periode (bijv. op 1 december die van november).
 * Nooit dubbel (unieke sleutel planning + periode) en geen inhaalslag voor oudere periodes.
 */
export async function runSchedule(scheduleId: string, today = todayAmsterdam()) {
  const s = await db.reportSchedule.findFirst({ where: { id: scheduleId, deletedAt: null, active: true }, include: { template: true, client: { select: { name: true, deletedAt: true } } } });
  if (!s || s.client.deletedAt) return 0;
  const freq = s.frequency as ReportFrequencyKey;
  const current = periodBounds(freq, today);
  const prev = periodBounds(freq, addDays(current.start, -1));
  if (prev.start < s.startDate) return 0;
  const exists = await db.report.findFirst({ where: { scheduleId: s.id, periodStart: prev.start } });
  if (exists) return 0;
  const label = periodLabel(prev.start, prev.end);
  try {
    const r = await db.$transaction(async (tx) => {
      const r = await tx.report.create({
        data: {
          title: `${s.title} ${label}`, type: s.template.type, clientId: s.clientId, templateId: s.templateId, scheduleId: s.id,
          periodStart: prev.start, periodEnd: prev.end, ownerId: s.ownerId, reviewerId: s.reviewerId,
          dueDate: addDays(prev.end, s.dueDays), blocks: blocksFromTemplate(asBlocks(s.template.blocks), blockId) as Prisma.InputJsonValue,
        },
      });
      await log(tx, r.id, null, `Automatisch aangemaakt vanuit de planning "${s.title}"`);
      return r;
    });
    if (r.ownerId) await emailNotifications(await notify([{ userId: r.ownerId, type: "report.status", title: `Nieuwe rapportage klaargezet: ${r.title}`, href: link(r.id), dedupeKey: `report-new:${r.id}` }]));
    return 1;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return 0; // tegelijk aangemaakt
    throw e;
  }
}

/** Dagelijkse taak: terugkerende rapportages klaarzetten. */
export async function dailyReports(today = todayAmsterdam()) {
  const ids = await db.reportSchedule.findMany({ where: { deletedAt: null, active: true }, select: { id: true } });
  let created = 0;
  for (const { id } of ids) {
    try { created += await runSchedule(id, today); } catch (e) { console.error("Rapportageplanning mislukt", id, e); }
  }
  return { created };
}

/** Centrale planning: per maand welke rapportages er moeten komen, hoe ver ze zijn en wat ontbreekt. */
export async function planningOverview(u: CurrentUser, month: string) {
  const start = day(`${month}-01`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const where = await reportScopeWhere(u, "rapportages.bekijken");
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  if (!where) return { rows: [], schedules: [], expected: [] };
  const reports = await db.report.findMany({
    where: { AND: [where, { deletedAt: null }, { OR: [{ dueDate: { gte: start, lt: end } }, { AND: [{ dueDate: null }, { periodEnd: { gte: addDays(start, -31), lt: end } }] }] }] },
    orderBy: [{ dueDate: "asc" }, { number: "asc" }],
    include: { client: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } }, reviewer: { select: { id: true, name: true } } },
  });
  const today = todayAmsterdam();
  const rows = reports.map((r) => {
    const blocks = asBlocks(r.blocks);
    const missing = blocks.filter(blockNeedsInput);
    return {
      id: r.id, code: reportCode(r.number), title: r.title, status: r.status as ReportStatusKey, client: r.client, owner: r.owner, reviewer: r.reviewer,
      period: periodLabel(r.periodStart, r.periodEnd), dueDate: r.dueDate ? isoDay(r.dueDate) : null,
      late: !!r.dueDate && r.dueDate < today && !["SHARED", "ARCHIVED"].includes(r.status),
      missing: missing.map((b) => b.title || "Blok"), waitingFor: [...new Set(missing.flatMap((b) => (b.assigneeId ? [b.assigneeId] : [])))],
    };
  });
  const schedules = await db.reportSchedule.findMany({
    where: { deletedAt: null, ...(cw ? { client: { AND: [{ deletedAt: null }, cw] } } : { id: "-" }) },
    orderBy: [{ active: "desc" }, { title: "asc" }],
    include: { client: { select: { id: true, name: true } }, template: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } }, reports: { orderBy: { periodStart: "desc" }, take: 1, select: { id: true, periodStart: true, periodEnd: true, status: true } } },
  });
  // Verwacht in deze maand maar nog niet aangemaakt (periode eindigt in de vorige maand)
  const expected = schedules.filter((s) => s.active).flatMap((s) => {
    const prev = periodBounds(s.frequency as ReportFrequencyKey, addDays(start, -1));
    if (prev.end.getTime() !== addDays(start, -1).getTime() || prev.start < s.startDate) return [];
    if (s.reports[0] && s.reports[0].periodStart.getTime() >= prev.start.getTime()) return [];
    return [{ scheduleId: s.id, title: `${s.title} ${periodLabel(prev.start, prev.end)}`, client: s.client, owner: s.owner, dueDate: isoDay(addDays(prev.end, s.dueDays)), createsOn: isoDay(start) }];
  });
  return {
    rows, expected,
    schedules: schedules.map((s) => ({
      id: s.id, title: s.title, client: s.client, template: s.template, owner: s.owner, frequency: s.frequency as ReportFrequencyKey,
      startDate: isoDay(s.startDate), dueDays: s.dueDays, active: s.active, ownerId: s.ownerId, reviewerId: s.reviewerId, clientId: s.clientId, templateId: s.templateId,
      next: isoDay(nextPeriod(s.frequency as ReportFrequencyKey, periodBounds(s.frequency as ReportFrequencyKey, today).start)),
      last: s.reports[0] ? { id: s.reports[0].id, period: periodLabel(s.reports[0].periodStart, s.reports[0].periodEnd), status: s.reports[0].status as ReportStatusKey } : null,
    })),
  };
}

/** Alle gedeelde links binnen het bereik, nieuwste eerst. */
export async function listShares(u: CurrentUser) {
  const where = await reportScopeWhere(u, "rapportages.bekijken");
  if (!where) return [];
  const rows = await db.reportShare.findMany({
    where: { report: { AND: [where, { deletedAt: null }] } }, orderBy: { createdAt: "desc" }, take: 300,
    include: { report: { select: { id: true, number: true, title: true, periodStart: true, periodEnd: true, client: { select: { id: true, name: true } } } }, version: { select: { version: true } } },
  });
  const now = new Date();
  return rows.map((s) => ({
    id: s.id, url: fixedUrl(`/r/${s.token}`), report: { id: s.report.id, code: reportCode(s.report.number), title: s.report.title, period: periodLabel(s.report.periodStart, s.report.periodEnd) },
    client: s.report.client, version: s.version.version, recipients: s.recipients, by: s.createdByName, at: s.createdAt.toISOString(),
    expiresAt: s.expiresAt?.toISOString() ?? null, revokedAt: s.revokedAt?.toISOString() ?? null,
    state: s.revokedAt ? ("revoked" as const) : s.expiresAt && s.expiresAt <= now ? ("expired" as const) : ("active" as const),
    views: s.viewCount, lastViewedAt: s.lastViewedAt?.toISOString() ?? null, downloads: s.downloadCount,
  }));
}

// ───────────────────────── Publieke link ─────────────────────────

/** Versie achter een deellink; null bij onbekend. Ingetrokken of verlopen geeft een status zonder inhoud. */
export async function publicReport(token: string, opts: { count?: "view" | "download" } = {}) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const s = await db.reportShare.findUnique({ where: { token }, include: { version: true, report: { select: { id: true, deletedAt: true } } } });
  if (!s || s.report.deletedAt) return null;
  if (s.revokedAt) return { state: "revoked" as const };
  if (s.expiresAt && s.expiresAt <= new Date()) return { state: "expired" as const };
  if (opts.count === "view") await db.reportShare.update({ where: { id: s.id }, data: { viewCount: { increment: 1 }, lastViewedAt: new Date() } });
  if (opts.count === "download") await db.reportShare.update({ where: { id: s.id }, data: { downloadCount: { increment: 1 } } });
  return { state: "ok" as const, reportId: s.report.id, content: s.version.content as unknown as ReportContent, expiresAt: s.expiresAt?.toISOString() ?? null };
}

/** Klantkaart: rapportagearchief van één klant, inclusief gearchiveerde (§18.9). */
export const clientReports = (u: CurrentUser, clientId: string) => listReports(u, { clientId, status: "alle" });

/** Interne PDF: goedgekeurd → laatste vaste versie; anders een concept van de huidige inhoud (met watermerk). */
export async function reportPdfContent(u: CurrentUser, id: string): Promise<{ content: ReportContent; draft: boolean; reportId: string }> {
  const r = await findReportFor(u, id, "rapportages.bekijken");
  if (isLocked(r.status)) {
    const v = await db.reportVersion.findFirst({ where: { reportId: r.id }, orderBy: { version: "desc" } });
    if (v) return { content: v.content as unknown as ReportContent, draft: false, reportId: r.id };
  }
  return { content: await snapshot(r.id, 0, null, null), draft: true, reportId: r.id };
}
