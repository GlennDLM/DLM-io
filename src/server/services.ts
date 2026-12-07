import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { parseEuroToCents } from "@/lib/format";
import { type Tier } from "@/lib/sales";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { scopeFor } from "@/server/clients";

/** Inkoopprijs is gevoelig: alleen voor wie diensten beheert of financiën mag inzien. */
export const canSeeCost = (u: CurrentUser) => !!scopeFor(u, "diensten.bewerken") || !!scopeFor(u, "financien.bekijken");

const euro = (msg: string, required: boolean) => z.string().trim().transform((v, ctx) => {
  if (!v) { if (required) ctx.addIssue({ code: "custom", message: msg }); return null; }
  const c = parseEuroToCents(v);
  if (c === null || c < 0) { ctx.addIssue({ code: "custom", message: "Ongeldig bedrag (bijv. 95,00)" }); return z.NEVER; }
  return c;
});

/** Staffels als tekst, één per regel: "10: 85,00" = vanaf 10 stuks € 85,00 per stuk. */
export function parseTiersText(text: string): { tiers: Tier[] } | { error: string } {
  const tiers: Tier[] = [];
  for (const raw of text.split(/\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = raw.match(/^(?:vanaf\s*)?(\d+(?:[.,]\d+)?)\s*[:=]\s*(?:€\s*)?(.+)$/i);
    const cents = m ? parseEuroToCents(m[2]) : null;
    if (!m || cents === null || cents < 0) return { error: `Staffel "${raw}" klopt niet. Gebruik bijv. "10: 85,00".` };
    tiers.push({ fromQty: Number(m[1].replace(",", ".")), priceCents: cents });
  }
  return { tiers: tiers.sort((a, b) => a.fromQty - b.fromQty) };
}
export const tiersToText = (t: Tier[]) => t.map((x) => `${String(x.fromQty).replace(".", ",")}: ${(x.priceCents / 100).toFixed(2).replace(".", ",")}`).join("\n");

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).optional().transform((v) => v || null);

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in").max(120),
  category: z.string().trim().min(1, "Kies een categorie").max(60),
  description: optText(2000),
  unit: z.string().trim().max(20).optional().transform((v) => v || "stuk"),
  price: euro("Vul een verkoopprijs in", true),
  cost: euro("", false).optional().transform((v) => v ?? null),
  vatRate: z.coerce.number().int().refine((v) => [0, 9, 21].includes(v), "Kies 0, 9 of 21%"),
  estimatedHours: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 10_000) { ctx.addIssue({ code: "custom", message: "Ongeldig aantal uren" }); return z.NEVER; }
    return Math.round(n * 60);
  }),
  interval: z.enum(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"]),
  tiers: z.string().optional().default(""),
  disciplineId: z.string().optional().transform((v) => v || null),
  projectTemplateId: z.string().optional().transform((v) => v || null),
  terms: optText(4000),
  isActive: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(100),
});
export type ServiceInput = z.infer<typeof serviceSchema>;

export class ServiceFieldError extends Error { constructor(public field: string, message: string) { super(message); } }

async function serviceData(v: ServiceInput) {
  const t = parseTiersText(v.tiers);
  if ("error" in t) throw new ServiceFieldError("tiers", t.error);
  if (v.disciplineId && !(await db.discipline.findUnique({ where: { id: v.disciplineId } }))) throw new ServiceFieldError("disciplineId", "Onbekend vakgebied");
  if (v.projectTemplateId && !(await db.projectTemplate.findUnique({ where: { id: v.projectTemplateId } }))) throw new ServiceFieldError("projectTemplateId", "Onbekende projecttemplate");
  return {
    name: v.name, category: v.category, description: v.description, unit: v.unit, priceCents: v.price!, costCents: v.cost, vatRate: v.vatRate,
    estimatedMinutes: v.estimatedHours, interval: v.interval, tiers: t.tiers.length ? t.tiers : undefined, disciplineId: v.disciplineId,
    projectTemplateId: v.projectTemplateId, terms: v.terms, isActive: v.isActive, sortOrder: v.sortOrder,
  };
}

const AUDIT = ["name", "category", "priceCents", "costCents", "vatRate", "interval", "isActive", "unit"] as const;

export async function saveService(actor: CurrentUser, id: string | null, v: ServiceInput) {
  if (!scopeFor(actor, id ? "diensten.bewerken" : "diensten.aanmaken")) throw new ForbiddenError();
  const data = await serviceData(v);
  const dup = await db.service.findFirst({ where: { deletedAt: null, name: { equals: v.name, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (dup) throw new ServiceFieldError("name", "Er bestaat al een dienst met deze naam");
  if (!id) {
    const s = await db.service.create({ data: { ...data, tiers: data.tiers ?? undefined } });
    await writeAudit({ action: "service.create", entityType: "service", entityId: s.id, actor, summary: `Dienst ${s.name} aangemaakt` });
    return s;
  }
  const before = await db.service.findFirst({ where: { id, deletedAt: null } });
  if (!before) throw new UserFacingError("Deze dienst bestaat niet meer.");
  const s = await db.service.update({ where: { id }, data: { ...data, tiers: data.tiers ?? [] } });
  await writeAudit({ action: "service.update", entityType: "service", entityId: id, actor, summary: `Dienst ${s.name} bijgewerkt`,
    changes: diff(before as unknown as Record<string, unknown>, s as unknown as Record<string, unknown>, [...AUDIT]) });
  return s;
}

export async function deleteService(actor: CurrentUser, id: string) {
  if (!scopeFor(actor, "diensten.verwijderen")) throw new ForbiddenError();
  const s = await db.service.findFirst({ where: { id, deletedAt: null } });
  if (!s) throw new UserFacingError("Deze dienst bestaat niet meer.");
  await db.service.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
  await writeAudit({ action: "service.delete", entityType: "service", entityId: id, actor, summary: `Dienst ${s.name} naar de prullenbak` });
}

/** Diensten voor overzicht en offertebouwer; inkoopprijs alleen voor wie die mag zien. */
export async function listServices(u: CurrentUser, opts: { activeOnly?: boolean } = {}) {
  const rows = await db.service.findMany({
    where: { deletedAt: null, ...(opts.activeOnly ? { isActive: true } : {}) },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { discipline: { select: { id: true, name: true, domain: true } }, projectTemplate: { select: { id: true, name: true } } },
  });
  const cost = canSeeCost(u);
  return rows.map((s) => ({
    id: s.id, name: s.name, category: s.category, description: s.description, unit: s.unit, priceCents: s.priceCents,
    costCents: cost ? s.costCents : null, vatRate: s.vatRate, estimatedMinutes: s.estimatedMinutes, interval: s.interval,
    tiers: (Array.isArray(s.tiers) ? s.tiers : []) as Tier[], discipline: s.discipline, projectTemplate: s.projectTemplate,
    terms: s.terms, isActive: s.isActive, sortOrder: s.sortOrder,
  }));
}
export type ServiceRow = Awaited<ReturnType<typeof listServices>>[number];
