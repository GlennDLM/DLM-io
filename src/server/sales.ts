import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { formatClientNumber, normalizeUrl } from "@/lib/clients";
import { parseEuroToCents } from "@/lib/format";
import { leadCode } from "@/lib/sales";
import { type Permission } from "@/lib/permissions";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { emailSchema } from "@/server/auth/policy";
import { clientScopeWhere, findDuplicate, logClientEvent, scopeFor } from "@/server/clients";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";

export class SalesFieldError extends Error { constructor(public field: string, message: string) { super(message); } }

// ───────────────────────── Bereik ─────────────────────────

/**
 * Leads en kansen binnen het bereik:
 *  alles → alles; team/vakgebied/toegewezen → eigen + kansen bij klanten die je mag zien; eigen → verantwoordelijk of aangemaakt.
 */
export async function leadScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.LeadWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.LeadWhereInput[] = [{ ownerId: u.id }, { createdById: u.id }];
  if (s === "eigen") return { OR: own };
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  return { OR: [...own, ...(cw ? [{ client: { AND: [{ deletedAt: null }, cw] } }] : [])] };
}

export async function findLeadFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await leadScopeWhere(u, p);
  const l = where ? await db.lead.findFirst({ where: { AND: [{ id, deletedAt: null }, where] }, include: { stage: true } }) : null;
  if (!l) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return l;
}

export const canAssignLeads = (u: CurrentUser) => !!scopeFor(u, "sales.toewijzen");
export const canManageStages = (u: CurrentUser) => scopeFor(u, "sales.bewerken") === "alles";

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).optional().transform((v) => v || null);

export const leadSchema = z.object({
  kind: z.enum(["LEAD", "OPPORTUNITY"]).default("LEAD"),
  title: z.string().trim().min(2, "Vul in waar de interesse in zit").max(160),
  companyName: optText(160),
  contactName: optText(120),
  email: z.string().trim().toLowerCase().optional().transform((v) => v || null).refine((v) => v === null || emailSchema.safeParse(v).success, "Ongeldig e-mailadres"),
  phone: optText(30).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer"),
  website: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const u = normalizeUrl(v);
    if (!u) { ctx.addIssue({ code: "custom", message: "Ongeldige website (bijv. voorbeeld.nl)" }); return z.NEVER; }
    return u;
  }),
  city: optText(80),
  kvkNumber: z.string().trim().optional().transform((v) => v?.replace(/\s/g, "") || null).refine((v) => v === null || /^\d{8}$/.test(v), "Een KvK-nummer heeft 8 cijfers"),
  source: optText(80),
  opportunityType: optText(80),
  serviceIds: z.array(z.string()).default([]),
  description: optText(5000),
  ownerId: z.string().optional().transform((v) => v || null),
  stageId: z.string().optional().transform((v) => v || null),
  value: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const c = parseEuroToCents(v);
    if (c === null || c < 0) { ctx.addIssue({ code: "custom", message: "Ongeldig bedrag (bijv. 2.500)" }); return z.NEVER; }
    return c;
  }),
  probability: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 100) { ctx.addIssue({ code: "custom", message: "Tussen 0 en 100%" }); return z.NEVER; }
    return n;
  }),
  followUpAt: z.string().trim().optional().transform((v) => (v ? new Date(v + "T00:00:00Z") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum"),
  clientId: z.string().optional().transform((v) => v || null),
}).superRefine((v, ctx) => {
  if (v.kind === "OPPORTUNITY" && !v.clientId) ctx.addIssue({ code: "custom", path: ["clientId"], message: "Kies de klant waar de kans bij hoort" });
  if (v.kind === "LEAD" && !v.companyName && !v.contactName) ctx.addIssue({ code: "custom", path: ["companyName"], message: "Vul een bedrijfsnaam of contactpersoon in" });
});
export type LeadInput = z.infer<typeof leadSchema>;

export function parseLeadForm(fd: FormData) {
  return leadSchema.safeParse({ ...Object.fromEntries(fd), serviceIds: fd.getAll("serviceIds").map(String) });
}

const leadLink = (id: string) => `/sales/leads/${id}`;

async function assertOwner(id: string | null) {
  if (!id) return;
  const u = await db.user.findFirst({ where: { id, status: { not: "DEACTIVATED" } } });
  if (!u) throw new SalesFieldError("ownerId", "Deze medewerker bestaat niet (meer)");
}

async function firstStage() {
  const s = await db.salesStage.findFirst({ where: { isActive: true, kind: "OPEN" }, orderBy: { sortOrder: "asc" } });
  if (!s) throw new UserFacingError("Er zijn geen pipelinefases. Voeg eerst een fase toe.");
  return s;
}

async function assertClient(u: CurrentUser, clientId: string | null) {
  if (!clientId) return null;
  const where = await clientScopeWhere(u, "klanten.bekijken");
  const c = where ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, where] } }) : null;
  if (!c) throw new SalesFieldError("clientId", "Deze klant bestaat niet of je hebt er geen toegang toe");
  return c;
}

const leadData = (v: LeadInput) => ({
  kind: v.kind, title: v.title, companyName: v.companyName, contactName: v.contactName, email: v.email, phone: v.phone, website: v.website,
  city: v.city, kvkNumber: v.kvkNumber, source: v.source, opportunityType: v.kind === "OPPORTUNITY" ? v.opportunityType : null,
  serviceIds: v.serviceIds, description: v.description, valueCents: v.value, probability: v.probability, followUpAt: v.followUpAt,
});

async function validServiceIds(ids: string[]) {
  if (!ids.length) return [];
  const found = await db.service.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true } });
  return found.map((s) => s.id);
}

// ───────────────────────── Aanmaken / wijzigen ─────────────────────────

export async function createLead(actor: CurrentUser, v: LeadInput) {
  if (!scopeFor(actor, "sales.aanmaken")) throw new ForbiddenError();
  const ownerId = canAssignLeads(actor) ? v.ownerId ?? actor.id : actor.id;
  await assertOwner(ownerId);
  const client = await assertClient(actor, v.clientId);
  const stage = v.stageId ? await db.salesStage.findFirst({ where: { id: v.stageId, isActive: true } }) : await firstStage();
  if (!stage) throw new SalesFieldError("stageId", "Onbekende fase");
  const sent: NewNotification[] = [];
  const lead = await db.$transaction(async (tx) => {
    const l = await tx.lead.create({
      data: {
        ...leadData(v), serviceIds: await validServiceIds(v.serviceIds), companyName: v.companyName ?? client?.name ?? null,
        ownerId, stageId: stage.id, clientId: client?.id ?? null, createdById: actor.id,
        closedAt: stage.kind === "OPEN" ? null : new Date(),
      },
    });
    await tx.leadActivity.create({ data: { leadId: l.id, type: "SYSTEM", body: v.kind === "OPPORTUNITY" ? `Kans gesignaleerd${v.opportunityType ? `: ${v.opportunityType}` : ""}` : `Lead aangemaakt${v.source ? ` (herkomst: ${v.source})` : ""}`, authorId: actor.id } });
    if (client) await logClientEvent(tx, client.id, actor, "opportunity", `Commerciële kans gesignaleerd: ${l.title}`);
    if (ownerId && ownerId !== actor.id) sent.push(...await notify([{ userId: ownerId, type: "sales.assigned", title: `${v.kind === "OPPORTUNITY" ? "Kans" : "Lead"} aan jou toegewezen: ${l.title}`, body: leadCode(l.number), href: leadLink(l.id), actorId: actor.id }], tx));
    await writeAudit({ action: "lead.create", entityType: "lead", entityId: l.id, actor, summary: `${v.kind === "OPPORTUNITY" ? "Kans" : "Lead"} ${leadCode(l.number)} ${l.title} aangemaakt` }, tx);
    return l;
  });
  await emailNotifications(sent);
  return lead;
}

const AUDIT = ["title", "companyName", "contactName", "email", "phone", "valueCents", "probability", "ownerId", "source"] as const;

export async function updateLead(actor: CurrentUser, id: string, v: LeadInput) {
  const before = await findLeadFor(actor, id, "sales.bewerken");
  const ownerChanged = (v.ownerId ?? before.ownerId) !== before.ownerId;
  if (ownerChanged && !canAssignLeads(actor)) throw new UserFacingError("Je hebt geen rechten om de verantwoordelijke te wijzigen.");
  if (ownerChanged) await assertOwner(v.ownerId);
  const client = before.convertedAt ? null : await assertClient(actor, v.clientId);
  const sent: NewNotification[] = [];
  await db.$transaction(async (tx) => {
    const data = {
      ...leadData(v), kind: before.convertedAt ? before.kind : v.kind, serviceIds: await validServiceIds(v.serviceIds),
      ...(before.convertedAt ? {} : { clientId: client?.id ?? null }), ...(ownerChanged ? { ownerId: v.ownerId } : {}),
    };
    const l = await tx.lead.update({ where: { id }, data });
    if (ownerChanged && v.ownerId) sent.push(...await notify([{ userId: v.ownerId, type: "sales.assigned", title: `${l.kind === "OPPORTUNITY" ? "Kans" : "Lead"} aan jou toegewezen: ${l.title}`, body: leadCode(l.number), href: leadLink(l.id), actorId: actor.id }], tx));
    const changes = diff(before as unknown as Record<string, unknown>, l as unknown as Record<string, unknown>, [...AUDIT]);
    if (Object.keys(changes).length) await writeAudit({ action: "lead.update", entityType: "lead", entityId: id, actor, summary: `${leadCode(l.number)} bijgewerkt`, changes }, tx);
  });
  await emailNotifications(sent);
}

/** Naar een andere pipelinefase; Verloren vraagt een reden. */
export async function moveLead(actor: CurrentUser, id: string, stageId: string, lostReason?: string | null) {
  const l = await findLeadFor(actor, id, "sales.bewerken");
  const stage = await db.salesStage.findFirst({ where: { id: stageId, isActive: true } });
  if (!stage) throw new UserFacingError("Deze fase bestaat niet (meer).");
  if (stage.id === l.stageId) return l;
  if (stage.kind === "LOST" && !lostReason?.trim()) throw new SalesFieldError("lostReason", "Geef aan waarom de lead verloren of gestopt is");
  await db.$transaction(async (tx) => {
    await tx.lead.update({ where: { id }, data: {
      stageId: stage.id, closedAt: stage.kind === "OPEN" ? null : new Date(), lostReason: stage.kind === "LOST" ? lostReason!.trim().slice(0, 500) : null,
      probability: null,
    } });
    await tx.leadActivity.create({ data: { leadId: id, type: "SYSTEM", body: `Fase: ${l.stage.name} → ${stage.name}${stage.kind === "LOST" ? ` (reden: ${lostReason!.trim()})` : ""}`, authorId: actor.id } });
    await writeAudit({ action: "lead.stage", entityType: "lead", entityId: id, actor, summary: `${leadCode(l.number)}: ${l.stage.name} → ${stage.name}` }, tx);
  });
}

export const activitySchema = z.object({
  type: z.enum(["NOTE", "CALL", "EMAIL", "MEETING"]),
  body: z.string().trim().min(1, "Schrijf wat er is besproken").max(5000),
  followUpAt: z.string().trim().optional().transform((v) => (v ? new Date(v + "T00:00:00Z") : undefined)),
});

export async function addLeadActivity(actor: CurrentUser, id: string, v: z.infer<typeof activitySchema>) {
  await findLeadFor(actor, id, "sales.bekijken");
  if (!scopeFor(actor, "sales.bewerken")) throw new ForbiddenError();
  await db.$transaction(async (tx) => {
    await tx.leadActivity.create({ data: { leadId: id, type: v.type, body: v.body, authorId: actor.id } });
    if (v.followUpAt) await tx.lead.update({ where: { id }, data: { followUpAt: v.followUpAt } });
  });
}

export async function softDeleteLead(actor: CurrentUser, id: string) {
  const l = await findLeadFor(actor, id, "sales.verwijderen");
  await db.lead.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit({ action: "lead.delete", entityType: "lead", entityId: id, actor, summary: `${leadCode(l.number)} ${l.title} naar de prullenbak` });
}

/**
 * Lead omzetten naar klant. Een bestaande klant (zelfde KvK-nummer of naam) krijgt geen
 * tweede dossier: de lead wordt dan aan die klant gekoppeld.
 */
export async function convertLead(actor: CurrentUser, id: string, opts: { useExistingId?: string | null } = {}) {
  const l = await findLeadFor(actor, id, "sales.bewerken");
  if (l.clientId) throw new UserFacingError("Deze lead is al aan een klant gekoppeld.");
  const name = l.companyName ?? l.contactName;
  if (!name) throw new UserFacingError("Vul eerst een bedrijfsnaam in.");
  let client = opts.useExistingId ? await assertClient(actor, opts.useExistingId) : null;
  if (!client) {
    const dup = await findDuplicate({ name, kvkNumber: l.kvkNumber });
    if (dup) {
      // Bestaande klant: koppelen (mits zichtbaar), nooit een tweede dossier
      client = await assertClient(actor, dup.id).catch(() => { throw new UserFacingError(`Klant ${dup.name} (${formatClientNumber(dup.number)}) bestaat al. Vraag de accountmanager om toegang.`); });
    }
  }
  if (!client && !scopeFor(actor, "klanten.aanmaken")) throw new UserFacingError("Je hebt geen rechten om klanten aan te maken.");
  const won = await db.salesStage.findFirst({ where: { kind: "WON", isActive: true }, orderBy: { sortOrder: "asc" } });
  return db.$transaction(async (tx) => {
    let c = client;
    let created = false;
    if (!c) {
      c = await tx.client.create({ data: {
        name, kvkNumber: l.kvkNumber, website: l.website, phone: l.phone, email: l.email, city: l.city, source: l.source,
        status: "ACTIVE", accountManagerId: l.ownerId ?? actor.id, createdById: actor.id, startDate: new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"),
      } });
      created = true;
      if (l.contactName) {
        const [firstName, ...rest] = l.contactName.split(" ");
        await tx.clientContact.create({ data: { clientId: c.id, firstName, lastName: rest.join(" "), email: l.email, phone: l.phone, isPrimary: true } });
      }
      await logClientEvent(tx, c.id, actor, "created", `Klant aangemaakt vanuit lead ${leadCode(l.number)}`);
      await writeAudit({ action: "client.create", entityType: "client", entityId: c.id, actor, summary: `Klant ${c.name} (${formatClientNumber(c.number)}) aangemaakt vanuit ${leadCode(l.number)}` }, tx);
    } else {
      await logClientEvent(tx, c.id, actor, "lead", `Lead ${leadCode(l.number)} gekoppeld: ${l.title}`);
    }
    await tx.lead.update({ where: { id }, data: { clientId: c.id, convertedAt: new Date(), ...(won && l.stage.kind === "OPEN" ? { stageId: won.id, closedAt: new Date() } : {}) } });
    await tx.quote.updateMany({ where: { leadId: id, clientId: null }, data: { clientId: c.id } });
    await tx.leadActivity.create({ data: { leadId: id, type: "SYSTEM", body: created ? `Omgezet naar klant ${c.name} (${formatClientNumber(c.number)})` : `Gekoppeld aan bestaande klant ${c.name} (${formatClientNumber(c.number)})`, authorId: actor.id } });
    return { client: c, created };
  });
}

// ───────────────────────── Overzicht en pipeline ─────────────────────────

export async function stages() {
  return db.salesStage.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
}

export type LeadFilters = { q?: string; owner?: string; kind?: string; stage?: string; open?: string; clientId?: string };

export async function listLeads(u: CurrentUser, f: LeadFilters = {}) {
  const where = await leadScopeWhere(u, "sales.bekijken");
  if (!where) return [];
  const q = f.q?.trim();
  const rows = await db.lead.findMany({
    where: { AND: [where, { deletedAt: null },
      f.owner === "me" ? { ownerId: u.id } : f.owner ? { ownerId: f.owner } : {},
      f.kind === "LEAD" || f.kind === "OPPORTUNITY" ? { kind: f.kind } : {},
      f.stage ? { stageId: f.stage } : {},
      f.clientId ? { clientId: f.clientId } : {},
      f.open === "1" ? { closedAt: null } : {},
      q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { companyName: { contains: q, mode: "insensitive" } }, { contactName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, ...(/^l-?\d+$/i.test(q) ? [{ number: Number(q.replace(/\D/g, "")) }] : [])] } : {},
    ] },
    orderBy: [{ followUpAt: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }],
    take: 500,
    include: { stage: true, owner: { select: { id: true, name: true, avatarUpdatedAt: true } }, client: { select: { id: true, name: true } }, _count: { select: { quotes: { where: { deletedAt: null } } } } },
  });
  return rows.map((l) => ({
    id: l.id, number: l.number, kind: l.kind, title: l.title, companyName: l.companyName, contactName: l.contactName, source: l.source,
    opportunityType: l.opportunityType, valueCents: l.valueCents, probability: l.probability ?? l.stage.probability, followUpAt: l.followUpAt?.toISOString().slice(0, 10) ?? null,
    stage: { id: l.stage.id, name: l.stage.name, kind: l.stage.kind }, owner: l.owner ? { id: l.owner.id, name: l.owner.name, avatar: l.owner.avatarUpdatedAt ? `/api/avatar/${l.owner.id}?v=${l.owner.avatarUpdatedAt.getTime()}` : null } : null,
    client: l.client, quotes: l._count.quotes, updatedAt: l.updatedAt.toISOString(), closed: !!l.closedAt,
  }));
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>[number];

// ───────────────────────── Fases beheren ─────────────────────────

export const stageSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in").max(60),
  kind: z.enum(["OPEN", "WON", "LOST"]),
  probability: z.coerce.number().int().min(0, "Tussen 0 en 100%").max(100, "Tussen 0 en 100%"),
});

export async function saveStage(actor: CurrentUser, id: string | null, v: z.infer<typeof stageSchema>) {
  if (!canManageStages(actor)) throw new ForbiddenError();
  const dup = await db.salesStage.findFirst({ where: { name: { equals: v.name, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (dup) throw new SalesFieldError("name", "Er bestaat al een fase met deze naam");
  if (id) {
    await db.salesStage.update({ where: { id }, data: v });
  } else {
    const last = await db.salesStage.findFirst({ orderBy: { sortOrder: "desc" } });
    const lost = await db.salesStage.findFirst({ where: { kind: { not: "OPEN" } }, orderBy: { sortOrder: "asc" } });
    // Nieuwe open fase vóór de afgesloten fases (Akkoord/Verloren)
    const sortOrder = v.kind === "OPEN" && lost ? lost.sortOrder - 1 : (last?.sortOrder ?? 0) + 10;
    if (v.kind === "OPEN" && lost) await db.salesStage.updateMany({ where: { sortOrder: { gte: lost.sortOrder } }, data: { sortOrder: { increment: 10 } } });
    await db.salesStage.create({ data: { ...v, sortOrder: v.kind === "OPEN" && lost ? sortOrder + 10 : sortOrder } });
  }
  await writeAudit({ action: id ? "stage.update" : "stage.create", entityType: "sales_stage", entityId: id ?? v.name, actor, summary: `Pipelinefase ${v.name} ${id ? "bijgewerkt" : "toegevoegd"}` });
}

export async function moveStage(actor: CurrentUser, id: string, dir: -1 | 1) {
  if (!canManageStages(actor)) throw new ForbiddenError();
  const list = await stages();
  const i = list.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  await db.$transaction([
    db.salesStage.update({ where: { id: list[i].id }, data: { sortOrder: list[j].sortOrder } }),
    db.salesStage.update({ where: { id: list[j].id }, data: { sortOrder: list[i].sortOrder } }),
  ]);
}

/** Fase verwijderen kan alleen zonder leads (anders eerst verplaatsen); er blijft altijd een open fase. */
export async function deleteStage(actor: CurrentUser, id: string) {
  if (!canManageStages(actor)) throw new ForbiddenError();
  const s = await db.salesStage.findUnique({ where: { id }, include: { _count: { select: { leads: true } } } });
  if (!s) return;
  if (s._count.leads) throw new UserFacingError(`Er staan nog ${s._count.leads} lead(s) in "${s.name}". Verplaats ze eerst naar een andere fase.`);
  if (s.kind === "OPEN" && (await db.salesStage.count({ where: { kind: "OPEN", isActive: true } })) <= 1) throw new UserFacingError("Er moet minstens één open fase blijven.");
  await db.salesStage.delete({ where: { id } });
  await writeAudit({ action: "stage.delete", entityType: "sales_stage", entityId: id, actor, summary: `Pipelinefase ${s.name} verwijderd` });
}

/** Keuzelijsten voor het lead-/kansformulier. */
export async function leadFormOptions(u: CurrentUser) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const [stageRows, staff, services, clients] = await Promise.all([
    stages(),
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.service.findMany({ where: { deletedAt: null, isActive: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, category: true } }),
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
  ]);
  return {
    stages: stageRows.map((s) => ({ value: s.id, label: s.name, kind: s.kind, probability: s.probability })),
    staff: staff.map((s) => ({ value: s.id, label: s.name })),
    services: services.map((s) => ({ value: s.id, label: s.name, category: s.category })),
    clients: clients.map((c) => ({ value: c.id, label: c.name })),
    canAssign: canAssignLeads(u), meId: u.id,
  };
}
export type LeadFormOptions = Awaited<ReturnType<typeof leadFormOptions>>;
