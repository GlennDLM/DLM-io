import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatCents } from "@/lib/format";
import {
  LOOSE_DECISIONS, LOOSE_STATUS, formatHours, formatInvoiceNumber, formatLooseNumber, invoiceLines, looseEditableByOwner, monthKey, parseDuration,
  type LooseStatusKey,
} from "@/lib/hours";
import { SUPER_ADMIN_KEY } from "@/lib/permissions";
import { todayAmsterdam } from "@/lib/tasks";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { scopeFor } from "@/server/clients";
import { FieldError, resolveLinks } from "@/server/hours";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";

type Tx = Prisma.TransactionClient;
type Actor = { id: string; name: string };

/** Verwerken (Arshed): losse_uren.goedkeuren met bereik "alles". Zij zien ook tarieven en bedragen. */
export const canProcessLoose = (u: CurrentUser) => scopeFor(u, "losse_uren.goedkeuren") === "alles";
export const canInvoice = (u: CurrentUser) => !!scopeFor(u, "financien.aanmaken");

export async function looseScopeWhere(u: CurrentUser): Promise<Prisma.LooseHoursWhereInput | null> {
  const scope = scopeFor(u, "losse_uren.bekijken");
  if (!scope) return null;
  if (scope === "alles" || canProcessLoose(u)) return {};
  if (scope === "team") {
    const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true } });
    if (me?.departmentId) return { OR: [{ userId: u.id }, { user: { departmentId: me.departmentId } }] };
  }
  return { userId: u.id };
}

async function log(tx: Tx, id: string, actor: Actor, summary: string, changes?: Record<string, { van: unknown; naar: unknown }>) {
  await tx.looseHoursEvent.create({ data: { looseHoursId: id, summary, actorId: actor.id, actorLabel: actor.name, changes: changes && Object.keys(changes).length ? (changes as Prisma.InputJsonValue) : undefined } });
}

/** Wie krijgt een melding bij nieuwe losse uren: wie ze via een rol mag verwerken; anders de super admins. */
async function processors(): Promise<string[]> {
  const viaRole = await db.user.findMany({
    where: { status: "ACTIVE", roles: { some: { role: { permissions: { some: { permission: "losse_uren.goedkeuren", scope: "alles" } } } } } },
    select: { id: true },
  });
  if (viaRole.length) return viaRole.map((u) => u.id);
  const admins = await db.user.findMany({ where: { status: "ACTIVE", roles: { some: { role: { key: SUPER_ADMIN_KEY } } } }, select: { id: true } });
  return admins.map((u) => u.id);
}

// ───────────────────────── Indienen (medewerker) ─────────────────────────

const id = z.string().trim().transform((v) => v || null);
export const looseSchema = z.object({
  date: z.string().trim().min(1, "Kies een datum").transform((v) => new Date(`${v}T00:00:00Z`)).refine((d) => !isNaN(d.getTime()), "Ongeldige datum")
    .refine((d) => d.getTime() <= todayAmsterdam().getTime(), "Losse uren registreer je achteraf (niet in de toekomst)"),
  duration: z.string().transform((v, ctx) => {
    const m = parseDuration(v);
    if (m === null || m <= 0 || m > 24 * 60) { ctx.addIssue({ code: "custom", message: "Vul de tijd in, bijv. 0,5 of 1:30" }); return z.NEVER; }
    return m;
  }),
  description: z.string().trim().min(3, "Beschrijf de uitgevoerde werkzaamheden").max(1000),
  clientId: id, projectId: id.optional().transform((v) => v ?? null),
  reason: z.string().trim().max(500).optional().transform((v) => v || null),
  priceAgreed: z.string().optional().transform((v) => v === "on"),
  priceAgreement: z.string().trim().max(500).optional().transform((v) => v || null), // alleen aanwezig bij een prijsafspraak
  notes: z.string().trim().max(1000).optional().transform((v) => v || null),
}).refine((v) => !v.priceAgreed || !!v.priceAgreement, { message: "Beschrijf de gemaakte prijsafspraak", path: ["priceAgreement"] });
export type LooseInput = z.infer<typeof looseSchema>;

export async function submitLoose(actor: CurrentUser, v: LooseInput) {
  const links = await resolveLinks(actor, { clientId: v.clientId, projectId: v.projectId, taskId: null });
  const sent: NewNotification[] = [];
  const l = await db.$transaction(async (tx) => {
    const l = await tx.looseHours.create({
      data: { userId: actor.id, clientId: links.clientId, projectId: links.projectId, date: v.date, minutes: v.duration, description: v.description,
        reason: v.reason, priceAgreed: v.priceAgreed, priceAgreement: v.priceAgreement, notes: v.notes },
      include: { client: { select: { name: true } } },
    });
    await log(tx, l.id, actor, `Ingediend: ${formatHours(l.minutes)} uur${l.client ? ` voor ${l.client.name}` : " (intern / nog in te delen)"}`);
    sent.push(...await notify((await processors()).map((userId) => ({
      userId, type: "loose.submitted" as const, title: `Losse uren van ${actor.name}: ${formatHours(l.minutes)} uur${l.client ? ` · ${l.client.name}` : ""}`,
      body: `${formatLooseNumber(l.number)} · ${l.description.slice(0, 120)}`, href: `/losse-uren?open=${l.id}`, actorId: actor.id,
    })), tx));
    await writeAudit({ action: "loose.submit", entityType: "loose_hours", entityId: l.id, actor, summary: `${formatLooseNumber(l.number)} ingediend (${formatHours(l.minutes)} uur)` }, tx);
    return l;
  });
  await emailNotifications(sent);
  return l;
}

/** Medewerker past de eigen registratie aan zolang die ingediend is of er info gevraagd is. */
export async function updateOwnLoose(actor: CurrentUser, looseId: string, v: LooseInput) {
  const before = await db.looseHours.findUnique({ where: { id: looseId } });
  if (!before || before.userId !== actor.id) throw new ForbiddenError();
  if (!looseEditableByOwner(before.status)) throw new UserFacingError("Deze registratie is al verwerkt en kan niet meer worden aangepast.");
  const links = await resolveLinks(actor, { clientId: v.clientId, projectId: v.projectId, taskId: null });
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.looseHours.update({
      where: { id: looseId },
      data: { clientId: links.clientId, projectId: links.projectId, date: v.date, minutes: v.duration, description: v.description, reason: v.reason,
        priceAgreed: v.priceAgreed, priceAgreement: v.priceAgreement, notes: v.notes, ...(before.status === "INFO_NEEDED" ? { status: "SUBMITTED" } : {}) },
    });
    const changes: Record<string, { van: unknown; naar: unknown }> = {};
    if (before.minutes !== v.duration) changes.minuten = { van: before.minutes, naar: v.duration };
    if (before.description !== v.description) changes.omschrijving = { van: before.description, naar: v.description };
    if (before.clientId !== links.clientId) changes.klant = { van: before.clientId, naar: links.clientId };
    await log(tx, looseId, actor, before.status === "INFO_NEEDED" ? "Aangevuld door medewerker en opnieuw ingediend" : "Aangepast door medewerker", changes);
    if (before.status === "INFO_NEEDED") {
      sent.push(...await notify((await processors()).map((userId) => ({ userId, type: "loose.submitted" as const, title: `${actor.name} heeft ${formatLooseNumber(before.number)} aangevuld`, href: `/losse-uren?open=${looseId}`, actorId: actor.id })), tx));
    }
  });
  await emailNotifications(sent);
}

// ───────────────────────── Verwerken (Arshed) ─────────────────────────

export const processSchema = z.object({
  status: z.enum(Object.keys(LOOSE_STATUS) as [LooseStatusKey, ...LooseStatusKey[]]),
  clientId: id, projectId: id, rateId: id.optional().transform((v) => v ?? null),
  billable: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const m = parseDuration(v);
    if (m === null || m < 0 || m > 24 * 60) { ctx.addIssue({ code: "custom", message: "Ongeldig aantal uren" }); return z.NEVER; }
    return m;
  }),
  discount: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 100) { ctx.addIssue({ code: "custom", message: "Korting tussen 0 en 100%" }); return z.NEVER; }
    return Math.round(n);
  }),
  note: z.string().trim().max(1000).optional().transform((v) => v || null),
});
export type ProcessInput = z.infer<typeof processSchema>;

/**
 * Besluit of correctie door Arshed. Correcties blijven zichtbaar in de historie (van → naar).
 * Goedkeuren als declarabel vereist een klant en een tarief (het tarief wordt vastgelegd).
 */
export async function processLoose(actor: CurrentUser, looseId: string, v: ProcessInput) {
  if (!canProcessLoose(actor)) throw new ForbiddenError();
  const before = await db.looseHours.findUnique({ where: { id: looseId }, include: { client: { select: { rateId: true } } } });
  if (!before) throw new UserFacingError("Deze registratie bestaat niet meer.");
  if (before.status === "READY_TO_INVOICE" || before.status === "INVOICED" || before.status === "PAID") {
    throw new UserFacingError("Deze uren zitten in een facturatieverzoek en kunnen niet meer worden gewijzigd. Annuleer eerst het facturatieverzoek.");
  }
  const changingStatus = v.status !== before.status;
  if (changingStatus && !LOOSE_DECISIONS[before.status].includes(v.status)) throw new UserFacingError(`Van “${LOOSE_STATUS[before.status].label}” naar “${LOOSE_STATUS[v.status].label}” kan niet.`);
  if ((v.status === "INFO_NEEDED" || v.status === "REJECTED") && changingStatus && !v.note) throw new FieldError("note", v.status === "REJECTED" ? "Geef een toelichting bij het afwijzen" : "Beschrijf welke informatie ontbreekt");
  if (v.clientId && v.clientId !== before.clientId && !(await db.client.findFirst({ where: { id: v.clientId, deletedAt: null } }))) throw new FieldError("clientId", "Deze klant bestaat niet (meer)");
  if (v.projectId && !(await db.project.findFirst({ where: { id: v.projectId, deletedAt: null, ...(v.clientId ? { OR: [{ clientId: v.clientId }, { clientId: null }] } : {}) } }))) throw new FieldError("projectId", "Dit project bestaat niet of hoort bij een andere klant");

  let rateCents: number | null = before.rateCents;
  let rateId = v.rateId ?? before.rateId;
  if (v.status === "APPROVED") {
    if (!v.clientId) throw new FieldError("clientId", "Koppel een klant om als declarabel goed te keuren");
    rateId = v.rateId ?? (v.clientId === before.clientId ? before.client?.rateId : (await db.client.findUnique({ where: { id: v.clientId }, select: { rateId: true } }))?.rateId) ?? (await db.hourlyRate.findFirst({ where: { isDefault: true, isActive: true } }))?.id ?? null;
    if (!rateId) throw new FieldError("rateId", "Kies een uurtarief (stel tarieven in via Instellingen → Tarieven)");
    const rate = await db.hourlyRate.findUnique({ where: { id: rateId } });
    if (!rate) throw new FieldError("rateId", "Dit tarief bestaat niet (meer)");
    rateCents = rate.cents;
  }
  const data = {
    status: v.status, clientId: v.clientId, projectId: v.projectId, rateId, rateCents,
    billableMinutes: v.billable ?? (v.status === "APPROVED" ? before.billableMinutes ?? before.minutes : before.billableMinutes),
    discountPercent: v.discount, reviewNote: changingStatus ? v.note : v.note ?? before.reviewNote,
  };
  const changes: Record<string, { van: unknown; naar: unknown }> = {};
  for (const [k, label] of [["status", "status"], ["clientId", "klant"], ["projectId", "project"], ["rateCents", "tarief (centen)"], ["billableMinutes", "declarabele minuten"], ["discountPercent", "korting %"]] as const) {
    const a = (before as Record<string, unknown>)[k] ?? null, b = (data as Record<string, unknown>)[k] ?? null;
    if (a !== b) changes[label] = { van: a, naar: b };
  }
  if (!Object.keys(changes).length && !v.note) return before;
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    await tx.looseHours.update({ where: { id: looseId }, data });
    const label = changingStatus ? `Status: ${LOOSE_STATUS[before.status].label} → ${LOOSE_STATUS[v.status].label}` : "Gecorrigeerd";
    await log(tx, looseId, actor, `${label}${v.note ? ` – ${v.note}` : ""}`, changes);
    if (changingStatus && before.userId !== actor.id) {
      sent.push(...await notify([{
        userId: before.userId, type: "loose.status", title: `${formatLooseNumber(before.number)}: ${LOOSE_STATUS[v.status].label.toLowerCase()}`,
        body: v.status === "INFO_NEEDED" ? `Gevraagd: ${v.note}` : v.note ?? before.description.slice(0, 120), href: `/losse-uren?open=${looseId}`, actorId: actor.id,
      }], tx));
    }
    await writeAudit({ action: "loose.process", entityType: "loose_hours", entityId: looseId, actor, summary: `${formatLooseNumber(before.number)}: ${label}`, changes }, tx);
  });
  await emailNotifications(sent);
}

// ───────────────────────── Facturatieverzoeken ─────────────────────────

const valueOf = (l: { billableMinutes: number | null; minutes: number; rateCents: number | null; discountPercent: number | null }) =>
  l.rateCents ? Math.round(((l.billableMinutes ?? l.minutes) / 60) * l.rateCents * (1 - (l.discountPercent ?? 0) / 100)) : 0;
export { valueOf as looseValueCents };

/**
 * Facturatieverzoek voor goedgekeurde losse uren van één klant.
 * Dubbel factureren is onmogelijk: alleen uren die nog "goedgekeurd" zijn én nog niet aan een verzoek
 * hangen worden in één atomische update meegenomen; anders wordt alles teruggedraaid.
 */
export async function createInvoiceRequest(actor: CurrentUser, clientId: string, ids: string[], note: string | null) {
  if (!canProcessLoose(actor) || !canInvoice(actor)) throw new ForbiddenError();
  const unique = [...new Set(ids)];
  if (!unique.length) throw new UserFacingError("Kies minstens één registratie.");
  const items = await db.looseHours.findMany({ where: { id: { in: unique } }, include: { rate: { select: { name: true } } } });
  if (items.length !== unique.length) throw new UserFacingError("Een of meer registraties bestaan niet meer.");
  if (items.some((i) => i.clientId !== clientId)) throw new UserFacingError("Alle uren moeten bij dezelfde klant horen.");
  if (items.some((i) => i.status !== "APPROVED" || i.invoiceRequestId)) throw new UserFacingError("Alleen goedgekeurde uren die nog niet in een facturatieverzoek zitten, kunnen worden meegenomen.");
  if (items.some((i) => !i.rateCents)) throw new UserFacingError("Niet alle uren hebben een tarief.");
  const { totalCents } = invoiceLines(items.map((i) => ({ minutes: i.billableMinutes ?? i.minutes, rateCents: i.rateCents!, discountPercent: i.discountPercent, rateName: i.rate?.name ?? "Tarief" })));
  const period = monthKey(items.reduce((max, i) => (i.date > max ? i.date : max), items[0].date));
  return db.$transaction(async (tx) => {
    const req = await tx.invoiceRequest.create({ data: { clientId, period, totalCents, note, createdById: actor.id } });
    const n = await tx.looseHours.updateMany({ where: { id: { in: unique }, status: "APPROVED", invoiceRequestId: null }, data: { status: "READY_TO_INVOICE", invoiceRequestId: req.id } });
    if (n.count !== unique.length) throw new UserFacingError("Een of meer uren zijn intussen al verwerkt. Er is niets aangemaakt; ververs de pagina.");
    for (const i of items) await log(tx, i.id, actor, `Klaar voor facturatie in ${formatInvoiceNumber(req.number)}`);
    await writeAudit({ action: "invoice_request.create", entityType: "invoice_request", entityId: req.id, actor, summary: `${formatInvoiceNumber(req.number)} aangemaakt: ${unique.length} registraties, ${formatCents(totalCents)} excl. btw` }, tx);
    return req;
  });
}

/** Gefactureerd → betaald; annuleren zet de uren terug naar "goedgekeurd" (opnieuw te factureren). */
export async function setInvoiceRequestStatus(actor: CurrentUser, reqId: string, status: "INVOICED" | "PAID" | "CANCELLED") {
  if (!canProcessLoose(actor) || !scopeFor(actor, "financien.bewerken")) throw new ForbiddenError();
  const req = await db.invoiceRequest.findUnique({ where: { id: reqId }, include: { looseHours: { select: { id: true } } } });
  if (!req) throw new UserFacingError("Dit facturatieverzoek bestaat niet meer.");
  const allowed: Record<string, string[]> = { OPEN: ["INVOICED", "CANCELLED"], INVOICED: ["PAID"], PAID: [], CANCELLED: [] };
  if (!allowed[req.status].includes(status)) throw new UserFacingError("Deze statuswijziging is niet mogelijk.");
  const label = { INVOICED: "Gefactureerd", PAID: "Betaald", CANCELLED: "Geannuleerd" }[status];
  await db.$transaction(async (tx) => {
    await tx.invoiceRequest.update({ where: { id: reqId }, data: { status, ...(status === "INVOICED" ? { invoicedAt: new Date() } : status === "PAID" ? { paidAt: new Date() } : {}) } });
    const ids = req.looseHours.map((l) => l.id);
    if (status === "CANCELLED") await tx.looseHours.updateMany({ where: { id: { in: ids } }, data: { status: "APPROVED", invoiceRequestId: null } });
    else await tx.looseHours.updateMany({ where: { id: { in: ids } }, data: { status } });
    for (const id of ids) await log(tx, id, actor, status === "CANCELLED" ? `${formatInvoiceNumber(req.number)} geannuleerd; uren weer goedgekeurd` : `${formatInvoiceNumber(req.number)}: ${label.toLowerCase()}`);
    await writeAudit({ action: "invoice_request.status", entityType: "invoice_request", entityId: reqId, actor, summary: `${formatInvoiceNumber(req.number)}: ${label}` }, tx);
  });
}

// ───────────────────────── Tarieven ─────────────────────────

export const rateSchema = z.object({
  name: z.string().trim().min(1, "Geef het tarief een naam").max(60),
  amount: z.string().trim().transform((v, ctx) => {
    const n = Number(v.replace(/[€\s.]/g, "").replace(",", "."));
    if (!v || !Number.isFinite(n) || n <= 0 || n > 10000) { ctx.addIssue({ code: "custom", message: "Vul een uurtarief in, bijv. 85 of 92,50" }); return z.NEVER; }
    return Math.round(n * 100);
  }),
  isDefault: z.string().optional().transform((v) => v === "on"),
  isActive: z.string().optional().transform((v) => v === "on"),
});

export async function saveRate(actor: CurrentUser, rateId: string | null, v: z.infer<typeof rateSchema>) {
  if (!scopeFor(actor, "financien.bewerken")) throw new ForbiddenError();
  const dup = await db.hourlyRate.findFirst({ where: { name: { equals: v.name, mode: "insensitive" }, ...(rateId ? { id: { not: rateId } } : {}) } });
  if (dup) throw new FieldError("name", "Er bestaat al een tarief met deze naam");
  await db.$transaction(async (tx) => {
    if (v.isDefault) await tx.hourlyRate.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    const data = { name: v.name, cents: v.amount, isDefault: v.isDefault, isActive: v.isDefault ? true : v.isActive };
    const r = rateId ? await tx.hourlyRate.update({ where: { id: rateId }, data }) : await tx.hourlyRate.create({ data });
    await writeAudit({ action: "rate.save", entityType: "hourly_rate", entityId: r.id, actor, summary: `Uurtarief ${r.name}: ${formatCents(r.cents)}${r.isDefault ? " (standaard)" : ""}` }, tx);
  });
}

export async function setClientRate(actor: CurrentUser, clientId: string, rateId: string | null) {
  if (!scopeFor(actor, "financien.bewerken")) throw new ForbiddenError();
  const c = await db.client.findFirst({ where: { id: clientId, deletedAt: null } });
  if (!c) throw new UserFacingError("Deze klant bestaat niet (meer).");
  const r = rateId ? await db.hourlyRate.findUnique({ where: { id: rateId } }) : null;
  if (rateId && !r) throw new UserFacingError("Dit tarief bestaat niet (meer).");
  await db.client.update({ where: { id: clientId }, data: { rateId } });
  await writeAudit({ action: "rate.client", entityType: "client", entityId: clientId, actor, summary: `Uurtarief voor ${c.name}: ${r ? `${r.name} (${formatCents(r.cents)})` : "standaard"}` });
}
