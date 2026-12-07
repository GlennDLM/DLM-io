import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatClientNumber } from "@/lib/clients";
import { formatCents, formatDateLong } from "@/lib/format";
import { type Permission } from "@/lib/permissions";
import { EDITABLE_QUOTE, type Interval, lineTotal, parseTiers, quoteCode, quoteTotals, tierPrice, type QuoteTotals } from "@/lib/sales";
import { todayAmsterdam } from "@/lib/tasks";
import { env } from "@/lib/env";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { emailSchema } from "@/server/auth/policy";
import { newToken, sha256 } from "@/server/auth/crypto";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { fixedUrl, mailConfigured, sendMail } from "@/server/mail";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";
import { createProject, type ProjectInput } from "@/server/projects";
import { findLeadFor } from "@/server/sales";

export class QuoteFieldError extends Error { constructor(public field: string, message: string) { super(message); } }

// ───────────────────────── Bereik ─────────────────────────

export async function quoteScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.QuoteWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.QuoteWhereInput[] = [{ ownerId: u.id }, { createdById: u.id }];
  if (s === "eigen") return { OR: own };
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  return { OR: [...own, ...(cw ? [{ client: { AND: [{ deletedAt: null }, cw] } }] : [])] };
}

export async function findQuoteFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await quoteScopeWhere(u, p);
  const q = where ? await db.quote.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!q) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return q;
}

export const canApproveQuotes = (u: CurrentUser) => !!scopeFor(u, "offertes.goedkeuren");
const link = (id: string) => `/sales/offertes/${id}`;
const publicLink = (token: string) => fixedUrl(`/o/${token}`);
const dayDate = (d: Date) => new Date(d.toISOString().slice(0, 10) + "T00:00:00Z");

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).optional().transform((v) => v || null);
const date = (msg: string) => z.string().trim().min(1, msg).transform((v) => new Date(v + "T00:00:00Z")).refine((d) => !isNaN(d.getTime()), "Ongeldige datum");

export const quoteSchema = z.object({
  title: z.string().trim().min(2, "Geef de offerte een titel").max(160),
  leadId: z.string().optional().transform((v) => v || null),
  clientId: z.string().optional().transform((v) => v || null),
  contactName: optText(120),
  contactEmail: z.string().trim().toLowerCase().optional().transform((v) => v || null).refine((v) => v === null || emailSchema.safeParse(v).success, "Ongeldig e-mailadres"),
  intro: optText(5000),
  terms: optText(20000),
  paymentTermDays: z.coerce.number().int().min(0, "Minimaal 0 dagen").max(120, "Maximaal 120 dagen"),
  validUntil: date("Kies tot wanneer de offerte geldig is"),
  ownerId: z.string().optional().transform((v) => v || null),
}).superRefine((v, ctx) => {
  if (!v.leadId && !v.clientId) ctx.addIssue({ code: "custom", path: ["clientId"], message: "Kies een klant of lead" });
});
export type QuoteInput = z.infer<typeof quoteSchema>;

const tierSchema = z.object({ fromQty: z.number().positive(), priceCents: z.number().int().min(0) });
export const lineSchema = z.object({
  serviceId: z.string().nullable().optional(),
  description: z.string().trim().min(1, "Elke regel heeft een omschrijving nodig").max(300),
  details: z.string().trim().max(3000).nullable().optional(),
  quantity: z.number().positive("Aantal moet groter dan 0 zijn").max(100_000),
  unit: z.string().trim().max(20).default("stuk"),
  unitPriceCents: z.number().int().min(0, "Prijs kan niet negatief zijn").max(100_000_000),
  tiers: z.array(tierSchema).max(10).nullable().optional(),
  discountPercent: z.number().int().min(0).max(100).nullable().optional(),
  vatRate: z.number().int().refine((v) => [0, 9, 21].includes(v), "Btw 0, 9 of 21%"),
  interval: z.enum(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"]),
  optional: z.boolean().default(false),
});
export const linesSchema = z.array(lineSchema).max(100, "Maximaal 100 regels");
export type LineInput = z.infer<typeof lineSchema>;

async function assertClient(u: CurrentUser, id: string | null) {
  if (!id) return null;
  const where = await clientScopeWhere(u, "klanten.bekijken");
  const c = where ? await db.client.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!c) throw new QuoteFieldError("clientId", "Deze klant bestaat niet of je hebt er geen toegang toe");
  return c;
}

async function resolveParty(u: CurrentUser, v: { leadId: string | null; clientId: string | null }) {
  const lead = v.leadId ? await findLeadFor(u, v.leadId, "sales.bekijken").catch(() => { throw new QuoteFieldError("leadId", "Deze lead bestaat niet of je hebt er geen toegang toe"); }) : null;
  const client = await assertClient(u, v.clientId ?? lead?.clientId ?? null);
  return { lead, client };
}

async function assertOwner(id: string | null) {
  if (!id) return;
  if (!(await db.user.findFirst({ where: { id, status: { not: "DEACTIVATED" } } }))) throw new QuoteFieldError("ownerId", "Deze medewerker bestaat niet (meer)");
}

async function logQuote(tx: Prisma.TransactionClient, quoteId: string, actor: { id: string } | null, type: string, summary: string) {
  await tx.quoteEvent.create({ data: { quoteId, type, summary, actorId: actor?.id ?? null } });
}

/** Lead verplaatsen naar een fase op naam (alleen vooruit, alleen open leads). */
async function advanceLead(tx: Prisma.TransactionClient, leadId: string | null, stageName: string, actorId: string | null) {
  if (!leadId) return;
  const lead = await tx.lead.findUnique({ where: { id: leadId }, include: { stage: true } });
  const target = await tx.salesStage.findFirst({ where: { name: stageName, isActive: true } });
  if (!lead || !target || lead.closedAt || lead.stage.sortOrder >= target.sortOrder) return;
  await tx.lead.update({ where: { id: leadId }, data: { stageId: target.id, probability: null, closedAt: target.kind === "OPEN" ? null : new Date() } });
  await tx.leadActivity.create({ data: { leadId, type: "SYSTEM", body: `Fase: ${lead.stage.name} → ${target.name} (via offerte)`, authorId: actorId } });
}

// ───────────────────────── Aanmaken / wijzigen ─────────────────────────

export async function quoteDefaults() {
  const s = await db.companySettings.findUnique({ where: { id: "default" } });
  const validity = s?.quoteValidityDays ?? 30;
  return {
    intro: s?.quoteIntro ?? null, terms: s?.quoteTerms ?? null, paymentTermDays: s?.paymentTermDays ?? 14,
    validUntil: new Date(todayAmsterdam().getTime() + validity * 86_400_000).toISOString().slice(0, 10), followUpDays: s?.quoteFollowUpDays ?? 7,
  };
}

export async function createQuote(actor: CurrentUser, v: QuoteInput, lines: LineInput[] = []) {
  if (!scopeFor(actor, "offertes.aanmaken")) throw new ForbiddenError();
  const { lead, client } = await resolveParty(actor, v);
  const ownerId = v.ownerId ?? actor.id;
  await assertOwner(ownerId);
  const q = await db.$transaction(async (tx) => {
    const q = await tx.quote.create({
      data: {
        title: v.title, leadId: lead?.id ?? null, clientId: client?.id ?? null,
        contactName: v.contactName ?? lead?.contactName ?? null, contactEmail: v.contactEmail ?? lead?.email ?? null,
        intro: v.intro, terms: v.terms, paymentTermDays: v.paymentTermDays, validUntil: v.validUntil, ownerId, token: newToken(24), createdById: actor.id,
        lines: { create: lines.map((l, i) => lineData(l, i)) },
      },
    });
    await logQuote(tx, q.id, actor, "created", "Offerte aangemaakt");
    await advanceLead(tx, lead?.id ?? null, "Offerte in voorbereiding", actor.id);
    if (lead) await tx.leadActivity.create({ data: { leadId: lead.id, type: "SYSTEM", body: `Offerte ${quoteCode(q.number)} aangemaakt`, authorId: actor.id } });
    await writeAudit({ action: "quote.create", entityType: "quote", entityId: q.id, actor, summary: `Offerte ${quoteCode(q.number)} ${q.title} aangemaakt` }, tx);
    return q;
  });
  return q;
}

const lineData = (l: LineInput, i: number) => ({
  serviceId: l.serviceId ?? null, description: l.description, details: l.details ?? null, quantity: l.quantity, unit: l.unit || "stuk",
  unitPriceCents: l.unitPriceCents, tiers: l.tiers?.length ? l.tiers : undefined, discountPercent: l.discountPercent || null,
  vatRate: l.vatRate, interval: l.interval, optional: l.optional, selected: !l.optional, sortOrder: i,
});

function assertEditable(q: { status: string }) {
  if (!EDITABLE_QUOTE.includes(q.status as never)) throw new UserFacingError("Een verstuurde offerte pas je aan via \"Nieuwe versie\".");
}

/** Kop en regels opslaan. Een inhoudelijke wijziging na goedkeuring vraagt opnieuw goedkeuring. */
export async function saveQuote(actor: CurrentUser, id: string, v: QuoteInput, lines: LineInput[]) {
  const q = await findQuoteFor(actor, id, "offertes.bewerken");
  assertEditable(q);
  const { lead, client } = await resolveParty(actor, v);
  if (v.ownerId && v.ownerId !== q.ownerId) await assertOwner(v.ownerId);
  await db.$transaction(async (tx) => {
    await tx.quoteLine.deleteMany({ where: { quoteId: id } });
    await tx.quote.update({
      where: { id },
      data: {
        title: v.title, leadId: lead?.id ?? null, clientId: client?.id ?? null, contactName: v.contactName, contactEmail: v.contactEmail,
        intro: v.intro, terms: v.terms, paymentTermDays: v.paymentTermDays, validUntil: v.validUntil, ownerId: v.ownerId ?? q.ownerId,
        ...(q.status !== "DRAFT" ? { status: "DRAFT", approvedAt: null, approvedById: null } : {}),
        lines: { create: lines.map((l, i) => lineData(l, i)) },
      },
    });
    await logQuote(tx, id, actor, "updated", q.status !== "DRAFT" ? "Offerte aangepast; opnieuw ter controle nodig" : "Offerte bijgewerkt");
  });
}

// ───────────────────────── Interne goedkeuring ─────────────────────────

async function approvers(exceptId: string) {
  const users = await db.user.findMany({
    where: { status: "ACTIVE", id: { not: exceptId }, OR: [{ roles: { some: { role: { key: "super_admin" } } } }, { roles: { some: { role: { permissions: { some: { permission: "offertes.goedkeuren" } } } } } }] },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

export async function submitForReview(actor: CurrentUser, id: string) {
  const q = await findQuoteFor(actor, id, "offertes.bewerken");
  if (q.status !== "DRAFT") throw new UserFacingError("Alleen een concept kan ter controle worden aangeboden.");
  if (!(await db.quoteLine.count({ where: { quoteId: id } }))) throw new UserFacingError("Voeg eerst minstens één regel toe.");
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.quote.update({ where: { id }, data: { status: "IN_REVIEW", reviewNote: null } });
    await logQuote(tx, id, actor, "review", "Ter controle aangeboden");
    sent.push(...await notify((await approvers(actor.id)).map((userId) => ({ userId, type: "quote.review" as const, title: `Offerte ter controle: ${q.title}`, body: quoteCode(q.number), href: link(id), actorId: actor.id })), tx));
  });
  await emailNotifications(sent);
}

export async function reviewQuote(actor: CurrentUser, id: string, approve: boolean, note: string | null) {
  if (!canApproveQuotes(actor)) throw new ForbiddenError();
  const q = await findQuoteFor(actor, id, "offertes.bekijken");
  if (q.status !== "IN_REVIEW") throw new UserFacingError("Deze offerte staat niet ter controle.");
  if (!approve && !note?.trim()) throw new QuoteFieldError("note", "Geef aan wat er moet worden aangepast");
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.quote.update({ where: { id }, data: approve ? { status: "APPROVED", approvedById: actor.id, approvedAt: new Date(), reviewNote: note?.trim() || null } : { status: "DRAFT", reviewNote: note!.trim() } });
    await logQuote(tx, id, actor, approve ? "approved" : "changes", approve ? `Goedgekeurd door ${actor.name}` : `Aanpassing gevraagd: ${note!.trim()}`);
    if (q.ownerId) sent.push(...await notify([{ userId: q.ownerId, type: "quote.status", title: approve ? `Offerte goedgekeurd: ${q.title}` : `Aanpassing gevraagd op offerte ${q.title}`, body: approve ? quoteCode(q.number) : note!.trim(), href: link(id), actorId: actor.id }], tx));
  });
  await emailNotifications(sent);
}

// ───────────────────────── Snapshot (bevroren versie) ─────────────────────────

export type SnapshotLine = {
  id: string; description: string; details: string | null; quantity: number; unit: string; unitPriceCents: number; listPriceCents: number;
  discountPercent: number | null; vatRate: number; interval: Interval; optional: boolean; selected: boolean; totalCents: number;
};
export type QuoteSnapshot = {
  number: number; code: string; version: number; title: string; date: string; validUntil: string; paymentTermDays: number;
  intro: string | null; terms: string | null;
  to: { company: string | null; contactName: string | null; email: string | null; address: string | null; city: string | null; kvk: string | null };
  from: { name: string; legalName: string | null; address: string | null; city: string | null; email: string | null; phone: string | null; website: string | null; kvk: string | null; vat: string | null; iban: string | null };
  owner: { name: string; email: string | null } | null;
  lines: SnapshotLine[]; totals: QuoteTotals;
  accepted?: { name: string; role: string | null; at: string };
};

/** Huidige offerte als bevroren weergave (ook gebruikt voor het voorbeeld en de PDF van een concept). */
export async function buildSnapshot(id: string): Promise<QuoteSnapshot> {
  const q = await db.quote.findUniqueOrThrow({
    where: { id },
    include: { lines: { orderBy: { sortOrder: "asc" } }, client: true, lead: true, owner: { select: { name: true, email: true } } },
  });
  const s = await db.companySettings.findUnique({ where: { id: "default" } });
  const lines: SnapshotLine[] = q.lines.map((l) => {
    const qty = Number(l.quantity);
    const tiers = parseTiers(l.tiers);
    const calc = { quantity: qty, unitPriceCents: l.unitPriceCents, tiers, discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval, optional: l.optional, selected: l.selected };
    return {
      id: l.id, description: l.description, details: l.details, quantity: qty, unit: l.unit, unitPriceCents: tierPrice(l.unitPriceCents, qty, tiers), listPriceCents: l.unitPriceCents,
      discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval, optional: l.optional, selected: l.selected, totalCents: lineTotal(calc),
    };
  });
  const c = q.client;
  return {
    number: q.number, code: quoteCode(q.number), version: q.version, title: q.title, date: todayAmsterdam().toISOString().slice(0, 10),
    validUntil: q.validUntil.toISOString().slice(0, 10), paymentTermDays: q.paymentTermDays, intro: q.intro, terms: q.terms,
    to: {
      company: c?.name ?? q.lead?.companyName ?? null, contactName: q.contactName, email: q.contactEmail,
      address: c ? [c.addressLine, c.postalCode].filter(Boolean).join(", ") || null : null, city: c?.city ?? q.lead?.city ?? null, kvk: c?.kvkNumber ?? q.lead?.kvkNumber ?? null,
    },
    from: {
      name: s?.companyName ?? "De Leo Media", legalName: s?.legalName ?? null, address: [s?.addressLine, s?.postalCode].filter(Boolean).join(", ") || null, city: s?.city ?? null,
      email: s?.email ?? null, phone: s?.phone ?? null, website: s?.website ?? null, kvk: s?.kvkNumber ?? null, vat: s?.vatNumber ?? null, iban: s?.iban ?? null,
    },
    owner: q.owner ? { name: q.owner.name, email: q.owner.email } : null,
    lines, totals: quoteTotals(lines.map((l) => ({ ...l, unitPriceCents: l.listPriceCents, tiers: parseTiers(q.lines.find((x) => x.id === l.id)?.tiers) }))),
  };
}

/** Totalen opnieuw uitrekenen vanuit een snapshot met andere keuzes voor de optionele regels. */
export function snapshotWithSelection(s: QuoteSnapshot, selectedOptional: string[]): QuoteSnapshot {
  const lines = s.lines.map((l) => (l.optional ? { ...l, selected: selectedOptional.includes(l.id) } : l));
  return { ...s, lines, totals: quoteTotals(lines.map((l) => ({ quantity: 1, unitPriceCents: l.totalCents, vatRate: l.vatRate, interval: l.interval, optional: l.optional, selected: l.selected }))) };
}

export async function latestSentVersion(quoteId: string) {
  return db.quoteVersion.findFirst({ where: { quoteId, reason: "verstuurd" }, orderBy: { createdAt: "desc" } });
}

// ───────────────────────── Versturen, nieuwe versie, verwijderen ─────────────────────────

/** Versturen: alleen goedgekeurd (of door iemand die zelf mag goedkeuren). Bevriest de versie en mailt de link. */
export async function sendQuote(actor: CurrentUser, id: string) {
  const q = await findQuoteFor(actor, id, "offertes.bewerken");
  if (!["DRAFT", "IN_REVIEW", "APPROVED"].includes(q.status)) throw new UserFacingError("Deze offerte is al verstuurd.");
  if (q.status !== "APPROVED" && !canApproveQuotes(actor)) throw new UserFacingError("Deze offerte moet eerst intern worden goedgekeurd.");
  if (!(await db.quoteLine.count({ where: { quoteId: id } }))) throw new UserFacingError("Voeg eerst minstens één regel toe.");
  if (q.validUntil < todayAmsterdam()) throw new QuoteFieldError("validUntil", "De geldigheidsdatum ligt in het verleden");
  const snap = await buildSnapshot(id);
  const { followUpDays } = await quoteDefaults();
  await db.$transaction(async (tx) => {
    await tx.quoteVersion.create({ data: { quoteId: id, version: q.version, snapshot: snap as unknown as Prisma.InputJsonValue, totalCents: snap.totals.firstYearCents, reason: "verstuurd", createdById: actor.id } });
    await tx.quote.update({ where: { id }, data: {
      status: "SENT", sentAt: new Date(), viewedAt: null, followUpAt: new Date(todayAmsterdam().getTime() + followUpDays * 86_400_000), remindedAt: null,
      ...(q.status !== "APPROVED" ? { approvedById: actor.id, approvedAt: new Date() } : {}),
    } });
    await logQuote(tx, id, actor, "sent", `Versie ${q.version} verstuurd${q.contactEmail ? ` aan ${q.contactEmail}` : ""}`);
    await advanceLead(tx, q.leadId, "Offerte verstuurd", actor.id);
    if (q.leadId) await tx.leadActivity.create({ data: { leadId: q.leadId, type: "SYSTEM", body: `Offerte ${quoteCode(q.number)} (versie ${q.version}) verstuurd`, authorId: actor.id } });
    await writeAudit({ action: "quote.send", entityType: "quote", entityId: id, actor, summary: `Offerte ${quoteCode(q.number)} versie ${q.version} verstuurd` }, tx);
  });
  const url = publicLink(q.token);
  let mailed = false;
  if (q.contactEmail && mailConfigured()) {
    const r = await sendMail(q.contactEmail, `Offerte ${snap.code}: ${q.title}`,
      `${q.contactName ? `Beste ${q.contactName},` : "Beste,"}\n\nHierbij ontvang je onze offerte "${q.title}". Je kunt hem online bekijken, downloaden als PDF en digitaal accepteren:\n${url}\n\nDe offerte is geldig tot en met ${formatDateLong(q.validUntil)}.\n\nMet vriendelijke groet,\n${snap.owner?.name ?? snap.from.name}\n${snap.from.name}`);
    mailed = r.sent;
  }
  return { url, mailed };
}

/** Nieuwe versie na versturen, afwijzing of verlopen: terug naar concept, versienummer +1. */
export async function newVersion(actor: CurrentUser, id: string) {
  const q = await findQuoteFor(actor, id, "offertes.bewerken");
  if (!["SENT", "VIEWED", "REJECTED", "EXPIRED"].includes(q.status)) throw new UserFacingError("Van deze offerte kun je geen nieuwe versie maken.");
  const validUntil = q.validUntil < todayAmsterdam() ? new Date((await quoteDefaults()).validUntil + "T00:00:00Z") : q.validUntil;
  await db.$transaction(async (tx) => {
    await tx.quote.update({ where: { id }, data: { status: "DRAFT", version: q.version + 1, approvedAt: null, approvedById: null, sentAt: null, viewedAt: null, rejectedAt: null, rejectReason: null, followUpAt: null, validUntil } });
    await logQuote(tx, id, actor, "version", `Versie ${q.version + 1} gestart`);
  });
}

export async function softDeleteQuote(actor: CurrentUser, id: string) {
  const q = await findQuoteFor(actor, id, "offertes.verwijderen");
  if (q.status === "ACCEPTED") throw new UserFacingError("Een geaccepteerde offerte blijft bewaard.");
  await db.quote.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit({ action: "quote.delete", entityType: "quote", entityId: id, actor, summary: `Offerte ${quoteCode(q.number)} naar de prullenbak` });
}

/** Na acceptatie: project aanmaken (template van de eerste dienst met een projecttemplate). */
export async function projectFromQuote(actor: CurrentUser, id: string) {
  const q = await findQuoteFor(actor, id, "offertes.bekijken");
  if (q.status !== "ACCEPTED") throw new UserFacingError("Maak pas een project aan als de offerte is geaccepteerd.");
  if (!q.clientId) throw new UserFacingError("Zet de lead eerst om naar een klant.");
  if (!scopeFor(actor, "projecten.aanmaken")) throw new UserFacingError("Je hebt geen rechten om projecten aan te maken.");
  // Eén project per offerte: bestaat het al, dan dat project teruggeven (geen dubbele projecten).
  const existing = await db.project.findFirst({ where: { quoteId: id, deletedAt: null } });
  if (existing) return Object.assign(existing, { existed: true as const });
  const lines = await db.quoteLine.findMany({ where: { quoteId: id, selected: true }, include: { service: { select: { projectTemplateId: true, estimatedMinutes: true } } }, orderBy: { sortOrder: "asc" } });
  const templateId = lines.find((l) => l.service?.projectTemplateId)?.service?.projectTemplateId ?? null;
  const hours = lines.reduce((s, l) => s + (l.service?.estimatedMinutes ?? 0) * Number(l.quantity), 0);
  const ver = q.acceptedVersionId ? await db.quoteVersion.findUnique({ where: { id: q.acceptedVersionId } }) : null;
  const snap = ver?.snapshot as unknown as QuoteSnapshot | undefined;
  const briefing = `Vanuit geaccepteerde offerte ${quoteCode(q.number)} (versie ${q.version}).\n\n${(snap?.lines ?? []).filter((l) => !l.optional || l.selected).map((l) => `- ${l.description}${l.quantity !== 1 ? ` (${l.quantity} ${l.unit})` : ""}`).join("\n")}`;
  const input: ProjectInput = {
    name: q.title, clientId: q.clientId, templateId, projectType: null, leadId: q.ownerId ?? actor.id, status: "ACTIVE", priority: "NORMAL",
    briefing: briefing.slice(0, 5000), startDate: null, deadline: null, budget: snap ? snap.totals.ONCE.subtotal : null, hoursBudget: hours ? Math.round(hours) : null, internalNotes: null,
  };
  const p = await createProject(actor, input);
  await db.project.update({ where: { id: p.id }, data: { quoteId: id } });
  await db.quoteEvent.create({ data: { quoteId: id, type: "project", summary: `Project aangemaakt: ${p.name}`, actorId: actor.id } });
  return Object.assign(p, { existed: false as const });
}

// ───────────────────────── Publieke pagina (klant) ─────────────────────────

/** Verlopen offertes markeren (dagelijks en bij openen). */
export async function expireQuotes() {
  const r = await db.quote.updateMany({ where: { status: { in: ["SENT", "VIEWED"] }, validUntil: { lt: todayAmsterdam() }, deletedAt: null }, data: { status: "EXPIRED" } });
  return r.count;
}

export async function publicQuote(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  await expireQuotes();
  const q = await db.quote.findUnique({ where: { token } });
  if (!q || q.deletedAt || ["DRAFT", "IN_REVIEW", "APPROVED"].includes(q.status) && !q.sentAt && q.version === 1) return null;
  const version = q.status === "ACCEPTED" && q.acceptedVersionId
    ? await db.quoteVersion.findUnique({ where: { id: q.acceptedVersionId } })
    : await latestSentVersion(q.id);
  if (!version) return null;
  return { quote: q, snapshot: version.snapshot as unknown as QuoteSnapshot, revising: ["DRAFT", "IN_REVIEW", "APPROVED"].includes(q.status) };
}

/** Eerste keer bekeken door de klant (niet als een ingelogde medewerker kijkt). */
export async function markViewed(token: string) {
  const q = await db.quote.findUnique({ where: { token } });
  if (!q || q.status !== "SENT") return;
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    const r = await tx.quote.updateMany({ where: { id: q.id, status: "SENT" }, data: { status: "VIEWED", viewedAt: new Date() } });
    if (!r.count) return;
    await logQuote(tx, q.id, null, "viewed", "Bekeken door de klant");
    if (q.ownerId) sent.push(...await notify([{ userId: q.ownerId, type: "quote.status", title: `Offerte bekeken: ${q.title}`, body: quoteCode(q.number), href: link(q.id) }], tx));
  });
  await emailNotifications(sent);
}

export const acceptSchema = z.object({
  name: z.string().trim().min(2, "Vul je volledige naam in").max(120),
  role: z.string().trim().max(120).optional().transform((v) => v || null),
  agree: z.literal("on", { message: "Ga akkoord met de offerte en de voorwaarden" }),
  optional: z.array(z.string()).default([]),
});

/** Digitale acceptatie: bevriest de geaccepteerde versie met de gekozen opties, naam, tijdstip en (gehasht) IP-adres. */
export async function acceptQuote(token: string, v: z.infer<typeof acceptSchema>, ip: string | null) {
  const pub = await publicQuote(token);
  if (!pub || !["SENT", "VIEWED"].includes(pub.quote.status)) throw new UserFacingError("Deze offerte kan niet (meer) worden geaccepteerd.");
  const q = pub.quote;
  const optionalIds = pub.snapshot.lines.filter((l) => l.optional).map((l) => l.id);
  const chosen = v.optional.filter((id) => optionalIds.includes(id));
  const snap: QuoteSnapshot = { ...snapshotWithSelection(pub.snapshot, chosen), accepted: { name: v.name, role: v.role, at: new Date().toISOString() } };
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    const ver = await tx.quoteVersion.create({ data: { quoteId: q.id, version: q.version, snapshot: snap as unknown as Prisma.InputJsonValue, totalCents: snap.totals.firstYearCents, reason: "geaccepteerd" } });
    const r = await tx.quote.updateMany({ where: { id: q.id, status: { in: ["SENT", "VIEWED"] } }, data: {
      status: "ACCEPTED", acceptedAt: new Date(), acceptedName: v.name, acceptedRole: v.role, acceptedVersionId: ver.id,
      acceptedIpHash: ip ? sha256(`${env.AUTH_SECRET}:${ip}`).slice(0, 32) : null, followUpAt: null,
    } });
    if (!r.count) throw new UserFacingError("Deze offerte is net al beantwoord.");
    for (const l of q ? await tx.quoteLine.findMany({ where: { quoteId: q.id, optional: true } }) : []) {
      await tx.quoteLine.update({ where: { id: l.id }, data: { selected: chosen.includes(l.id) } });
    }
    await logQuote(tx, q.id, null, "accepted", `Geaccepteerd door ${v.name}${v.role ? ` (${v.role})` : ""}${chosen.length ? `, met ${chosen.length} optie(s)` : ""}`);
    if (q.leadId) {
      const won = await tx.salesStage.findFirst({ where: { kind: "WON", isActive: true }, orderBy: { sortOrder: "asc" } });
      if (won) await tx.lead.update({ where: { id: q.leadId }, data: { stageId: won.id, closedAt: new Date(), valueCents: snap.totals.firstYearCents } });
      await tx.leadActivity.create({ data: { leadId: q.leadId, type: "SYSTEM", body: `Offerte ${quoteCode(q.number)} geaccepteerd door ${v.name}` } });
    }
    if (q.clientId) await tx.clientEvent.create({ data: { clientId: q.clientId, type: "quote", summary: `Offerte ${quoteCode(q.number)} geaccepteerd (${formatCents(snap.totals.firstYearCents)} eerste jaar)`, actorLabel: v.name } });
    if (q.ownerId) sent.push(...await notify([{ userId: q.ownerId, type: "quote.status", title: `Offerte geaccepteerd: ${q.title}`, body: `${quoteCode(q.number)} door ${v.name}`, href: link(q.id) }], tx));
    await writeAudit({ action: "quote.accept", entityType: "quote", entityId: q.id, actor: null, summary: `Offerte ${quoteCode(q.number)} geaccepteerd door ${v.name}` }, tx);
  });
  await emailNotifications(sent);
}

export async function rejectQuote(token: string, reason: string) {
  const pub = await publicQuote(token);
  if (!pub || !["SENT", "VIEWED"].includes(pub.quote.status)) throw new UserFacingError("Deze offerte kan niet (meer) worden afgewezen.");
  const q = pub.quote;
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.quote.update({ where: { id: q.id }, data: { status: "REJECTED", rejectedAt: new Date(), rejectReason: reason.trim().slice(0, 1000) || null, followUpAt: null } });
    await logQuote(tx, q.id, null, "rejected", `Afgewezen door de klant${reason.trim() ? `: ${reason.trim()}` : ""}`);
    if (q.leadId) await tx.leadActivity.create({ data: { leadId: q.leadId, type: "SYSTEM", body: `Offerte ${quoteCode(q.number)} afgewezen${reason.trim() ? `: ${reason.trim()}` : ""}` } });
    if (q.ownerId) sent.push(...await notify([{ userId: q.ownerId, type: "quote.status", title: `Offerte afgewezen: ${q.title}`, body: reason.trim() || quoteCode(q.number), href: link(q.id) }], tx));
  });
  await emailNotifications(sent);
}

// ───────────────────────── Overzichten ─────────────────────────

export async function listQuotes(u: CurrentUser, f: { q?: string; status?: string; clientId?: string; leadId?: string } = {}) {
  const where = await quoteScopeWhere(u, "offertes.bekijken");
  if (!where) return [];
  await expireQuotes();
  const q = f.q?.trim();
  const rows = await db.quote.findMany({
    where: { AND: [where, { deletedAt: null }, f.status ? { status: f.status as never } : {}, f.clientId ? { clientId: f.clientId } : {}, f.leadId ? { leadId: f.leadId } : {},
      q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, { lead: { companyName: { contains: q, mode: "insensitive" } } }, ...(/^o-?\d+$/i.test(q) ? [{ number: Number(q.replace(/\D/g, "")) }] : [])] } : {}] },
    orderBy: { updatedAt: "desc" }, take: 300,
    include: { lines: true, client: { select: { id: true, name: true, number: true } }, lead: { select: { id: true, number: true, companyName: true, contactName: true } }, owner: { select: { id: true, name: true } } },
  });
  return rows.map((r) => {
    const t = quoteTotals(r.lines.map((l) => ({ quantity: Number(l.quantity), unitPriceCents: l.unitPriceCents, tiers: parseTiers(l.tiers), discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval, optional: l.optional, selected: l.selected })));
    return {
      id: r.id, number: r.number, title: r.title, status: r.status, version: r.version, validUntil: r.validUntil.toISOString().slice(0, 10),
      party: r.client ? `${r.client.name} (${formatClientNumber(r.client.number)})` : r.lead ? (r.lead.companyName ?? r.lead.contactName ?? "Lead") : "–",
      clientId: r.clientId, leadId: r.leadId, owner: r.owner, onceCents: t.ONCE.subtotal, monthlyCents: t.MONTHLY.subtotal, yearlyCents: t.YEARLY.subtotal + t.QUARTERLY.subtotal * 4, firstYearCents: t.firstYearCents,
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}
export type QuoteRow = Awaited<ReturnType<typeof listQuotes>>[number];

/** Dagelijkse taak: verlopen offertes en (via meldingen bij openen) opvolging. */
export async function dailySales() {
  return { expiredQuotes: await expireQuotes() };
}

export const dayOnly = dayDate;
