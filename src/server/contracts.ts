import "server-only";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatCents, formatDateLong, parseEuroToCents } from "@/lib/format";
import { type Permission } from "@/lib/permissions";
import { type Interval, quoteTotals } from "@/lib/sales";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import {
  PERIOD_LABEL, activeInPeriod, addMonths, contractCode, contractSignal, dayInPeriod, dueInPeriod, hoursToMinutes, hoursUsage, isoDate,
  noticeEffective, periodEnd, periodOf, periodStart, type ContractStatusKey,
} from "@/lib/contracts";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { newToken } from "@/server/auth/crypto";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";
import { objectSize, presignUpload, storageMode } from "@/server/storage";
import type { QuoteSnapshot } from "@/server/quotes";

export class ContractFieldError extends Error { constructor(public field: string, message: string) { super(message); } }

// ───────────────────────── Bereik ─────────────────────────

export async function contractScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.ContractWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.ContractWhereInput[] = [{ ownerId: u.id }, { createdById: u.id }];
  if (s === "eigen") return { OR: own };
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  return { OR: [...own, ...(cw ? [{ client: { AND: [{ deletedAt: null }, cw] } }] : [])] };
}

export async function findContractFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await contractScopeWhere(u, p);
  const c = where ? await db.contract.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!c) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return c;
}

const link = (id: string) => `/sales/contracten/${id}`;
const actorLabel = (a: { name: string } | null) => a?.name ?? "Systeem";
async function logContract(tx: Prisma.TransactionClient, contractId: string, actor: { id: string; name: string } | null, type: string, summary: string) {
  await tx.contractEvent.create({ data: { contractId, type, summary, actorId: actor?.id ?? null, actorLabel: actorLabel(actor) } });
}

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).optional().transform((v) => v || null);
const optDate = z.string().trim().optional().transform((v, ctx) => {
  if (!v) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (isNaN(d.getTime())) { ctx.addIssue({ code: "custom", message: "Ongeldige datum" }); return z.NEVER; }
  return d;
});
const bool = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());

export const contractSchema = z.object({
  title: z.string().trim().min(2, "Vul een omschrijving in").max(160),
  clientId: z.string().min(1, "Kies een klant"),
  startDate: z.string().trim().min(1, "Vul een startdatum in").transform((v) => new Date(`${v}T00:00:00Z`)).refine((d) => !isNaN(d.getTime()), "Ongeldige datum"),
  endDate: optDate,
  noticeMonths: z.coerce.number().int("Hele maanden").min(0).max(24, "Maximaal 24 maanden"),
  autoRenew: bool,
  renewalMonths: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1).max(60).nullable()),
  ownerId: z.string().optional().transform((v) => v || null),
  includedHours: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 1000) { ctx.addIssue({ code: "custom", message: "Vul een aantal uren in (bijv. 8 of 7,5)" }); return z.NEVER; }
    return Math.round(n * 100) / 100;
  }),
  includedWork: optText(3000),
  extraRate: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const c = parseEuroToCents(v);
    if (c === null || c < 0) { ctx.addIssue({ code: "custom", message: "Ongeldig bedrag" }); return z.NEVER; }
    return c;
  }),
  billingDay: z.coerce.number().int().min(1, "Tussen 1 en 28").max(28, "Tussen 1 en 28"),
  autoInvoice: bool,
  notes: optText(3000),
}).superRefine((v, ctx) => {
  if (v.endDate && v.endDate <= v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "De einddatum ligt na de startdatum" });
});
export type ContractInput = z.infer<typeof contractSchema>;

export const contractLineSchema = z.object({
  serviceId: z.string().nullable().optional().transform((v) => v || null),
  description: z.string().trim().min(1, "Vul bij iedere regel een omschrijving in").max(300),
  quantity: z.number().positive("Aantal moet groter dan 0 zijn").max(100000),
  unit: z.string().trim().max(20).default("stuk"),
  unitPriceCents: z.number().int().min(0).max(100_000_000),
  discountPercent: z.number().int().min(0).max(100).nullable().optional().transform((v) => v || null),
  vatRate: z.number().int().refine((v) => [0, 9, 21].includes(v), "Kies 0, 9 of 21%"),
  interval: z.enum(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"]),
});
export const deliverableSchema = z.object({
  name: z.string().trim().min(1, "Vul bij iedere deliverable een naam in").max(160),
  quantity: z.number().int().min(1).max(10000),
  period: z.enum(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"]),
});
export const recurringTaskSchema = z.object({
  id: z.string().optional().nullable(),
  title: z.string().trim().min(2, "Vul bij ieder terugkerend werk een titel in").max(160),
  description: z.string().trim().max(2000).nullable().optional().transform((v) => v || null),
  assigneeId: z.string().nullable().optional().transform((v) => v || null),
  interval: z.enum(["MONTHLY", "QUARTERLY", "YEARLY"]),
  dayOfMonth: z.number().int().min(1).max(31),
  estimateMins: z.number().int().min(0).max(100_000).nullable().optional().transform((v) => v || null),
  isActive: z.boolean(),
});
export const partsSchema = z.object({
  lines: z.array(contractLineSchema).max(100),
  deliverables: z.array(deliverableSchema).max(50),
  recurringTasks: z.array(recurringTaskSchema).max(50),
});
export type ContractParts = z.infer<typeof partsSchema>;

async function assertRefs(u: CurrentUser, v: ContractInput, parts?: ContractParts) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const client = cw ? await db.client.findFirst({ where: { AND: [{ id: v.clientId, deletedAt: null }, cw] } }) : null;
  if (!client) throw new ContractFieldError("clientId", "Deze klant bestaat niet of je hebt er geen toegang toe");
  const users = [v.ownerId, ...(parts?.recurringTasks.map((t) => t.assigneeId) ?? [])].filter(Boolean) as string[];
  if (users.length && (await db.user.count({ where: { id: { in: [...new Set(users)] }, status: { not: "DEACTIVATED" } } })) !== new Set(users).size) {
    throw new ContractFieldError("ownerId", "Een gekozen medewerker bestaat niet (meer)");
  }
  return client;
}

const headerData = (v: ContractInput) => ({
  title: v.title, clientId: v.clientId, startDate: v.startDate, endDate: v.endDate, noticeMonths: v.noticeMonths, autoRenew: v.autoRenew,
  renewalMonths: v.autoRenew ? (v.renewalMonths ?? 12) : null, ownerId: v.ownerId, includedHoursMonthly: v.includedHours, includedWork: v.includedWork,
  extraRateCents: v.extraRate, billingDay: v.billingDay, autoInvoice: v.autoInvoice, notes: v.notes,
});
const lineRows = (lines: ContractParts["lines"]) => lines.map((l, i) => ({ ...l, unit: l.unit || "stuk", sortOrder: i }));

// ───────────────────────── Aanmaken en wijzigen ─────────────────────────

export async function createContract(actor: CurrentUser, v: ContractInput, parts: ContractParts = { lines: [], deliverables: [], recurringTasks: [] }) {
  if (!scopeFor(actor, "contracten.aanmaken")) throw new ForbiddenError();
  const client = await assertRefs(actor, v, parts);
  return db.$transaction(async (tx) => {
    const c = await tx.contract.create({
      data: {
        ...headerData(v), ownerId: v.ownerId ?? actor.id, createdById: actor.id,
        lines: { create: lineRows(parts.lines) },
        deliverables: { create: parts.deliverables.map((d, i) => ({ ...d, sortOrder: i })) },
        recurringTasks: { create: parts.recurringTasks.map((t, i) => ({ title: t.title, description: t.description, assigneeId: t.assigneeId, interval: t.interval, dayOfMonth: t.dayOfMonth, estimateMins: t.estimateMins, isActive: t.isActive, sortOrder: i })) },
      },
    });
    await logContract(tx, c.id, actor, "created", "Contract aangemaakt (concept)");
    await tx.clientEvent.create({ data: { clientId: client.id, type: "contract", summary: `Contract ${contractCode(c.number)} aangemaakt: ${c.title}`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "contract.create", entityType: "contract", entityId: c.id, actor, summary: `Contract ${contractCode(c.number)} ${c.title} aangemaakt` }, tx);
    return c;
  });
}

/** Kop en onderdelen opslaan. Terugkerend werk behoudt zijn id (anders zou het in dezelfde periode opnieuw worden aangemaakt). */
export async function saveContract(actor: CurrentUser, id: string, v: ContractInput, parts: ContractParts) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status === "ENDED") throw new UserFacingError("Een beëindigd contract kan niet meer worden gewijzigd.");
  if (c.clientId !== v.clientId && c.status !== "DRAFT") throw new ContractFieldError("clientId", "De klant van een lopend contract kan niet worden gewijzigd");
  await assertRefs(actor, v, parts);
  const keep = parts.recurringTasks.map((t) => t.id).filter(Boolean) as string[];
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: headerData(v) });
    await tx.contractLine.deleteMany({ where: { contractId: id } });
    await tx.contractLine.createMany({ data: lineRows(parts.lines).map((l) => ({ ...l, contractId: id })) });
    await tx.contractDeliverable.deleteMany({ where: { contractId: id } });
    await tx.contractDeliverable.createMany({ data: parts.deliverables.map((d, i) => ({ ...d, sortOrder: i, contractId: id })) });
    await tx.contractRecurringTask.deleteMany({ where: { contractId: id, id: { notIn: keep } } });
    for (const [i, { id: tid, ...t }] of parts.recurringTasks.entries()) {
      if (tid && (await tx.contractRecurringTask.findFirst({ where: { id: tid, contractId: id } }))) await tx.contractRecurringTask.update({ where: { id: tid }, data: { ...t, sortOrder: i } });
      else await tx.contractRecurringTask.create({ data: { ...t, sortOrder: i, contractId: id } });
    }
    await logContract(tx, id, actor, "updated", "Contract gewijzigd");
    await writeAudit({ action: "contract.update", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} gewijzigd` }, tx);
  });
}

/** Concept → lopend. Daarna direct de automatische stappen voor de huidige periode. */
export async function activateContract(actor: CurrentUser, id: string) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status !== "DRAFT") throw new UserFacingError("Dit contract is al gestart.");
  if (!(await db.contractLine.count({ where: { contractId: id } }))) throw new UserFacingError("Voeg eerst minstens één afgenomen dienst toe.");
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: { status: "ACTIVE" } });
    await logContract(tx, id, actor, "activated", `Contract gestart per ${formatDateLong(c.startDate)}`);
    await tx.clientEvent.create({ data: { clientId: c.clientId, type: "contract", summary: `Contract ${contractCode(c.number)} gestart`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "contract.activate", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} gestart` }, tx);
  });
  return runContract(id, todayAmsterdam(), actor);
}

export const noticeSchema = z.object({
  date: z.string().trim().min(1, "Vul de datum van de opzegging in").transform((v) => new Date(`${v}T00:00:00Z`)).refine((d) => !isNaN(d.getTime()), "Ongeldige datum"),
  by: z.enum(["klant", "De Leo Media"]),
  reason: optText(1000),
});

/** Opzeggen: de einddatum volgt uit de opzegtermijn en (bij stilzwijgende verlenging) de verlengingsperiode. */
export async function giveNotice(actor: CurrentUser, id: string, v: z.infer<typeof noticeSchema>) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status !== "ACTIVE") throw new UserFacingError("Alleen een lopend contract kan worden opgezegd.");
  const effective = noticeEffective(c, v.date);
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: { status: "NOTICE_GIVEN", noticeGivenAt: v.date, noticeEffectiveAt: effective, noticeBy: v.by, noticeReason: v.reason } });
    const s = `Opgezegd door ${v.by} op ${formatDateLong(v.date)}; loopt tot en met ${formatDateLong(effective)}${v.reason ? ` (${v.reason})` : ""}`;
    await logContract(tx, id, actor, "notice", s);
    await tx.clientEvent.create({ data: { clientId: c.clientId, type: "contract", summary: `Contract ${contractCode(c.number)}: ${s}`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "contract.notice", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} opgezegd` }, tx);
  });
  return effective;
}

export async function withdrawNotice(actor: CurrentUser, id: string) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status !== "NOTICE_GIVEN") throw new UserFacingError("Dit contract is niet opgezegd.");
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: { status: "ACTIVE", noticeGivenAt: null, noticeEffectiveAt: null, noticeBy: null, noticeReason: null } });
    await logContract(tx, id, actor, "notice-withdrawn", "Opzegging ingetrokken");
  });
}

/** Handmatig verlengen met de verlengingsperiode (of 12 maanden). */
export async function renewContract(actor: CurrentUser, id: string) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status !== "ACTIVE" || !c.endDate) throw new UserFacingError("Alleen een lopend contract met een einddatum kan worden verlengd.");
  const next = addMonths(c.endDate, c.renewalMonths || 12);
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: { endDate: next } });
    await logContract(tx, id, actor, "renewed", `Verlengd tot en met ${formatDateLong(next)}`);
    await tx.clientEvent.create({ data: { clientId: c.clientId, type: "contract", summary: `Contract ${contractCode(c.number)} verlengd tot en met ${formatDateLong(next)}`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "contract.renew", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} verlengd` }, tx);
  });
  return next;
}

export async function endContract(actor: CurrentUser, id: string) {
  const c = await findContractFor(actor, id, "contracten.bewerken");
  if (c.status === "ENDED") throw new UserFacingError("Dit contract is al beëindigd.");
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id }, data: { status: "ENDED", endedAt: new Date() } });
    await logContract(tx, id, actor, "ended", "Contract beëindigd");
    await tx.clientEvent.create({ data: { clientId: c.clientId, type: "contract", summary: `Contract ${contractCode(c.number)} beëindigd`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "contract.end", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} beëindigd` }, tx);
  });
}

export async function softDeleteContract(actor: CurrentUser, id: string) {
  const c = await findContractFor(actor, id, "contracten.verwijderen");
  if (c.status === "ACTIVE" || c.status === "NOTICE_GIVEN") throw new UserFacingError("Beëindig het contract eerst; een lopend contract kan niet worden verwijderd.");
  await db.contract.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit({ action: "contract.delete", entityType: "contract", entityId: id, actor, summary: `Contract ${contractCode(c.number)} naar de prullenbak` });
}

// ───────────────────────── Automatisch: taken, facturatieverzoeken, verlenging ─────────────────────────

/** Eén automatische stap uitvoeren als die er nog niet is (unieke sleutel); geeft false bij een herhaling. */
async function once(contractId: string, kind: string, refKey: string, period: string, fn: (tx: Prisma.TransactionClient) => Promise<{ resultId?: string | null; summary: string }>) {
  try {
    return await db.$transaction(async (tx) => {
      const run = await tx.contractRun.create({ data: { contractId, kind, refKey, period, summary: "" } });
      const r = await fn(tx);
      await tx.contractRun.update({ where: { id: run.id }, data: { resultId: r.resultId ?? null, summary: r.summary } });
      return true;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false;
    throw e;
  }
}

export type RunResult = { tasks: number; invoices: number; signals: number; renewed: number; ended: number };

/**
 * Automatische stappen voor één contract op `today` (dagelijks en na starten; veilig om te herhalen):
 * - einddatum verstreken: stilzwijgend verlengen of beëindigen; opzegging verstreken: beëindigen;
 * - terugkerend werk voor deze maand als taak;
 * - facturatieverzoek voor de termijnen van deze maand (vanaf de facturatiedag);
 * - opzeg-/einddatum in zicht: verlengingstaak en melding voor de verantwoordelijke.
 */
export async function runContract(id: string, today: Date, actor: { id: string; name: string } | null = null): Promise<RunResult> {
  const res: RunResult = { tasks: 0, invoices: 0, signals: 0, renewed: 0, ended: 0 };
  let c = await db.contract.findUnique({ where: { id }, include: { lines: { orderBy: { sortOrder: "asc" } }, recurringTasks: { where: { isActive: true } }, client: { select: { id: true, name: true } } } });
  if (!c || c.deletedAt || (c.status !== "ACTIVE" && c.status !== "NOTICE_GIVEN")) return res;
  const sent: NewNotification[] = [];

  // Status bijwerken
  if (c.status === "NOTICE_GIVEN" && c.noticeEffectiveAt && c.noticeEffectiveAt < today) {
    if (await once(id, "end", "notice", isoDate(c.noticeEffectiveAt), async (tx) => {
      await tx.contract.update({ where: { id }, data: { status: "ENDED", endedAt: new Date() } });
      await logContract(tx, id, null, "ended", `Beëindigd na opzegging (${formatDateLong(c!.noticeEffectiveAt!)})`);
      return { summary: "Beëindigd na opzegging" };
    })) res.ended++;
    return res;
  }
  while (c.status === "ACTIVE" && c.endDate && c.endDate < today) {
    const end = c.endDate;
    if (c.autoRenew) {
      const next = addMonths(end, c.renewalMonths || 12);
      await once(id, "renew", "auto", isoDate(end), async (tx) => {
        await tx.contract.update({ where: { id }, data: { endDate: next } });
        await logContract(tx, id, null, "renewed", `Stilzwijgend verlengd tot en met ${formatDateLong(next)}`);
        await tx.clientEvent.create({ data: { clientId: c!.clientId, type: "contract", summary: `Contract ${contractCode(c!.number)} stilzwijgend verlengd tot en met ${formatDateLong(next)}`, actorLabel: "Systeem" } });
        return { summary: `Verlengd tot ${isoDate(next)}` };
      });
      res.renewed++;
      c = { ...c, endDate: next };
    } else {
      if (await once(id, "end", "term", isoDate(end), async (tx) => {
        await tx.contract.update({ where: { id }, data: { status: "ENDED", endedAt: new Date() } });
        await logContract(tx, id, null, "ended", `Beëindigd: einddatum ${formatDateLong(end)} verstreken (geen verlenging)`);
        return { summary: "Beëindigd op einddatum" };
      })) res.ended++;
      return res;
    }
  }

  const period = periodOf(today);
  const label = PERIOD_LABEL(period);
  if (activeInPeriod(c, period)) {
    // Terugkerend werk
    for (const rt of c.recurringTasks) {
      if (!dueInPeriod(rt.interval as Interval, c.startDate, period)) continue;
      const due = dayInPeriod(period, rt.dayOfMonth);
      const assigneeId = rt.assigneeId ?? c.ownerId; // zonder uitvoerder: de verantwoordelijke van het contract
      const created = await once(id, "task", rt.id, period, async (tx) => {
        const t = await tx.task.create({
          data: {
            title: `${rt.title} – ${label}`, description: rt.description, kind: "CONTRACT", clientId: c!.clientId, assigneeId,
            dueDate: due, estimateMinutes: rt.estimateMins, createdById: actor?.id ?? null,
          },
        });
        await tx.taskEvent.create({ data: { taskId: t.id, type: "created", summary: `Automatisch aangemaakt vanuit contract ${contractCode(c!.number)}`, actorId: actor?.id ?? null, actorLabel: actorLabel(actor) } });
        if (assigneeId) sent.push(...await notify([{ userId: assigneeId, type: "task.assigned", title: `Nieuwe taak: ${t.title}`, body: `Uit contract ${contractCode(c!.number)} (${c!.client.name})`, href: `/taken/${t.id}`, actorId: actor?.id ?? null }], tx));
        return { resultId: t.id, summary: `Taak ${t.title}` };
      });
      if (created) res.tasks++;
    }
    // Facturatieverzoek voor de termijnen van deze maand
    const due = c.lines.filter((l) => dueInPeriod(l.interval as Interval, c!.startDate, period));
    if (c.autoInvoice && due.length && today.getUTCDate() >= c.billingDay) {
      const created = await once(id, "invoice", "all", period, async (tx) => {
        const rows = due.map((l, i) => {
          const qty = Number(l.quantity);
          const amount = Math.round(l.unitPriceCents * qty * (1 - (l.discountPercent ?? 0) / 100));
          const what = l.interval === "ONCE" ? "eenmalig" : l.interval === "MONTHLY" ? label : l.interval === "QUARTERLY" ? `kwartaal vanaf ${label}` : `jaar vanaf ${label}`;
          return { description: `${l.description} (${what})`, quantity: qty, unitPriceCents: l.unitPriceCents, amountCents: amount, vatRate: l.vatRate, sortOrder: i };
        });
        const total = rows.reduce((s, r) => s + r.amountCents, 0);
        const req = await tx.invoiceRequest.create({
          data: { clientId: c!.clientId, contractId: id, period, totalCents: total, note: `Contract ${contractCode(c!.number)}: termijnen ${label}`, createdById: actor?.id ?? null, lines: { create: rows } },
        });
        await logContract(tx, id, actor, "invoice", `Facturatieverzoek F-${String(req.number).padStart(4, "0")} voorbereid voor ${label} (${formatCents(total)})`);
        return { resultId: req.id, summary: `Facturatieverzoek ${formatCents(total)}` };
      });
      if (created) res.invoices++;
    }
  }

  // Signalering: opzeg- of einddatum in zicht → verlengingstaak + melding (één keer per einddatum)
  const settings = await db.companySettings.findUnique({ where: { id: "default" } });
  const sig = contractSignal({ ...c, status: c.status as ContractStatusKey }, today, settings?.contractReminderDays ?? 60);
  if (sig && c.endDate) {
    const what = sig.kind === "notice" ? `Uiterste opzegdatum ${formatDateLong(sig.date)}` : `Loopt af op ${formatDateLong(sig.date)}`;
    const created = await once(id, "renewal", "signal", isoDate(c.endDate), async (tx) => {
      const t = await tx.task.create({
        data: {
          title: `Contract ${contractCode(c!.number)} verlengen of opzeggen – ${c!.client.name}`, kind: "CONTRACT", clientId: c!.clientId, assigneeId: c!.ownerId, dueDate: sig.date,
          description: `${what}. Bespreek met de klant of het contract "${c!.title}" wordt voortgezet, aangepast of beëindigd.\n\nContract: ${link(id)}`, priority: "HIGH",
        },
      });
      await tx.taskEvent.create({ data: { taskId: t.id, type: "created", summary: `Automatisch aangemaakt: ${what.toLowerCase()}`, actorLabel: "Systeem" } });
      await logContract(tx, id, null, "signal", `${what}: verlengingstaak aangemaakt`);
      if (c!.ownerId) sent.push(...await notify([{ userId: c!.ownerId, type: "contract.signal", title: `Contract ${contractCode(c!.number)}: ${what.toLowerCase()}`, body: c!.client.name, href: link(id) }], tx));
      return { resultId: t.id, summary: "Verlengingstaak" };
    });
    if (created) res.signals++;
  }
  await emailNotifications(sent);
  return res;
}

/** Dagelijkse taak: alle lopende en opgezegde contracten. */
export async function dailyContracts(today = todayAmsterdam()) {
  const ids = await db.contract.findMany({ where: { deletedAt: null, status: { in: ["ACTIVE", "NOTICE_GIVEN"] } }, select: { id: true } });
  const total: RunResult = { tasks: 0, invoices: 0, signals: 0, renewed: 0, ended: 0 };
  for (const { id } of ids) {
    try {
      const r = await runContract(id, today);
      for (const k of Object.keys(total) as (keyof RunResult)[]) total[k] += r[k];
    } catch (e) { console.error("contract run", id, e); }
  }
  return { contracts: ids.length, ...total };
}

// ───────────────────────── Inbegrepen uren ─────────────────────────

/** Gebruikte contracturen van de klant per maand (geregistreerde contracturen + losse uren "binnen contract"). */
export async function hoursPerPeriod(clientId: string, periods: string[]) {
  const from = periodStart(periods[0]), to = periodEnd(periods[periods.length - 1]);
  const [entries, loose] = await Promise.all([
    db.timeEntry.findMany({ where: { clientId, kind: "CONTRACT", status: { not: "REJECTED" }, date: { gte: from, lte: to } }, select: { date: true, minutes: true } }),
    db.looseHours.findMany({ where: { clientId, status: "IN_CONTRACT", date: { gte: from, lte: to } }, select: { date: true, minutes: true, billableMinutes: true } }),
  ]);
  const map = new Map(periods.map((p) => [p, 0]));
  for (const e of entries) { const p = periodOf(e.date); if (map.has(p)) map.set(p, map.get(p)! + e.minutes); }
  for (const l of loose) { const p = periodOf(l.date); if (map.has(p)) map.set(p, map.get(p)! + (l.billableMinutes ?? l.minutes)); }
  return map;
}

export async function contractHours(c: { clientId: string; includedHoursMonthly: Prisma.Decimal | null; extraRateCents: number | null; startDate: Date }, today = todayAmsterdam(), months = 6) {
  const periods: string[] = [];
  for (let i = months - 1; i >= 0; i--) { const p = periodOf(addMonths(periodStart(periodOf(today)), -i)); if (periodEnd(p) >= c.startDate) periods.push(p); }
  if (!periods.length) periods.push(periodOf(today));
  const used = await hoursPerPeriod(c.clientId, periods);
  const included = hoursToMinutes(c.includedHoursMonthly ? Number(c.includedHoursMonthly) : 0);
  return periods.map((p) => ({ period: p, label: PERIOD_LABEL(p), ...hoursUsage(used.get(p) ?? 0, included, c.extraRateCents) }));
}

// ───────────────────────── Overzichten ─────────────────────────

const totalsOf = (lines: { quantity: Prisma.Decimal; unitPriceCents: number; discountPercent: number | null; vatRate: number; interval: string }[]) =>
  quoteTotals(lines.map((l) => ({ quantity: Number(l.quantity), unitPriceCents: l.unitPriceCents, discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval })));

export async function listContracts(u: CurrentUser, f: { q?: string; status?: string; clientId?: string; signal?: string } = {}) {
  const where = await contractScopeWhere(u, "contracten.bekijken");
  if (!where) return [];
  const q = f.q?.trim();
  const rows = await db.contract.findMany({
    where: { AND: [where, { deletedAt: null }, f.clientId ? { clientId: f.clientId } : {},
      f.status === "afgerond" ? { status: "ENDED" } : f.status === "concept" ? { status: "DRAFT" } : f.status === "alle" ? {} : { status: { in: ["ACTIVE", "NOTICE_GIVEN"] } },
      q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, ...(/^c-?\d+$/i.test(q) ? [{ number: Number(q.replace(/\D/g, "")) }] : [])] } : {}] },
    orderBy: [{ endDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], take: 500,
    include: { lines: true, client: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } } },
  });
  const settings = await db.companySettings.findUnique({ where: { id: "default" } });
  const today = todayAmsterdam();
  const out = rows.map((c) => {
    const t = totalsOf(c.lines);
    const sig = contractSignal({ ...c, status: c.status as ContractStatusKey }, today, settings?.contractReminderDays ?? 60);
    return {
      id: c.id, number: c.number, title: c.title, status: c.status as ContractStatusKey, client: c.client, owner: c.owner,
      startDate: isoDay(c.startDate), endDate: c.endDate ? isoDay(c.endDate) : null, noticeEffectiveAt: c.noticeEffectiveAt ? isoDay(c.noticeEffectiveAt) : null,
      autoRenew: c.autoRenew, monthlyCents: t.MONTHLY.subtotal + Math.round(t.QUARTERLY.subtotal / 3) + Math.round(t.YEARLY.subtotal / 12), onceCents: t.ONCE.subtotal,
      yearCents: t.MONTHLY.subtotal * 12 + t.QUARTERLY.subtotal * 4 + t.YEARLY.subtotal,
      includedHours: c.includedHoursMonthly ? Number(c.includedHoursMonthly) : null,
      signal: sig ? { kind: sig.kind, date: isoDay(sig.date), days: sig.days } : null,
    };
  });
  return f.signal === "1" ? out.filter((c) => c.signal) : out;
}
export type ContractRow = Awaited<ReturnType<typeof listContracts>>[number];

// ───────────────────────── Vanuit een geaccepteerde offerte ─────────────────────────

/** Contract (concept) uit de geaccepteerde versie van een offerte; één contract per offerte. */
export async function contractFromQuote(actor: CurrentUser, quoteId: string) {
  if (!scopeFor(actor, "contracten.aanmaken")) throw new UserFacingError("Je hebt geen rechten om contracten aan te maken.");
  const q = await db.quote.findFirst({ where: { id: quoteId, deletedAt: null }, include: { contract: true, lines: { orderBy: { sortOrder: "asc" } } } });
  if (!q || q.status !== "ACCEPTED") throw new UserFacingError("Maak pas een contract als de offerte is geaccepteerd.");
  if (!q.clientId) throw new UserFacingError("Zet de lead eerst om naar een klant.");
  if (q.contract && !q.contract.deletedAt) return { contract: q.contract, created: false };
  const ver = q.acceptedVersionId ? await db.quoteVersion.findUnique({ where: { id: q.acceptedVersionId } }) : null;
  const snap = ver?.snapshot as unknown as QuoteSnapshot | undefined;
  const chosen = (snap?.lines ?? []).filter((l) => !l.optional || l.selected);
  const serviceOf = new Map(q.lines.map((l) => [l.id, l.serviceId]));
  const today = todayAmsterdam();
  const recurring = chosen.some((l) => l.interval !== "ONCE");
  const v: ContractInput = {
    title: q.title, clientId: q.clientId, startDate: today, endDate: recurring ? addMonths(today, 12) : null, noticeMonths: 1, autoRenew: recurring, renewalMonths: 12,
    ownerId: q.ownerId ?? actor.id, includedHours: null, includedWork: null, extraRate: null, billingDay: 1, autoInvoice: true,
    notes: `Overgedragen vanuit offerte O-${String(q.number).padStart(4, "0")} (versie ${q.version}).`,
  };
  const parts: ContractParts = {
    lines: chosen.map((l) => ({
      serviceId: serviceOf.get(l.id) ?? null, description: l.description, quantity: l.quantity, unit: l.unit, unitPriceCents: l.unitPriceCents,
      discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval,
    })),
    deliverables: [], recurringTasks: [],
  };
  const c = await createContract(actor, v, parts);
  await db.$transaction(async (tx) => {
    await tx.contract.update({ where: { id: c.id }, data: { quoteId } });
    await tx.quoteEvent.create({ data: { quoteId, type: "contract", summary: `Contract ${contractCode(c.number)} aangemaakt`, actorId: actor.id } });
  });
  return { contract: c, created: true };
}

// ───────────────────────── Documenten ─────────────────────────

const safeName = (n: string) => n.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "bestand";
export const MAX_DOC_BYTES = 50 * 1024 ** 2;
export const fileSchema = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive().max(MAX_DOC_BYTES, "Maximaal 50 MB per bestand"), type: z.string().max(120) });

/** Stap 1: ondertekende uploadlink voor een (ondertekend) contractdocument. */
export async function startContractUpload(actor: CurrentUser, contractId: string, f: z.infer<typeof fileSchema>) {
  await findContractFor(actor, contractId, "contracten.bewerken");
  if (storageMode() === "none") throw new UserFacingError("De bestandsopslag is nog niet ingesteld (S3/R2).");
  const name = safeName(f.name);
  const file = await db.storedFile.create({ data: { storageKey: `c/${contractId}/${newToken(9)}/${name}`, name, size: BigInt(f.size), contentType: f.type || "application/octet-stream", uploadedById: actor.id, uploadedByLabel: actor.name, contractId } });
  return { fileId: file.id, url: (await presignUpload(file.storageKey, f.size)).url };
}

/** Stap 2: controleren of het bestand volledig is aangekomen. */
export async function finishContractUpload(actor: CurrentUser, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.contractId || f.uploadedById !== actor.id) throw new ForbiddenError();
  await findContractFor(actor, f.contractId, "contracten.bewerken");
  const size = await objectSize(f.storageKey);
  if (size === null || size !== Number(f.size)) throw new UserFacingError(`${f.name} is niet (volledig) geüpload. Probeer het opnieuw.`);
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: fileId }, data: { uploadedAt: new Date() } });
    await logContract(tx, f.contractId!, actor, "document", `Document toegevoegd: ${f.name}`);
  });
}

export async function removeContractFile(actor: CurrentUser, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.contractId) throw new ForbiddenError();
  await findContractFor(actor, f.contractId, "contracten.bewerken");
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: fileId }, data: { deletedAt: new Date() } });
    await logContract(tx, f.contractId!, actor, "document", `Document verwijderd: ${f.name}`);
  });
}

/** Keuzelijsten voor het contractformulier. */
export async function contractFormOptions(u: CurrentUser) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const [clients, staff, services] = await Promise.all([
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.service.findMany({ where: { deletedAt: null, isActive: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, category: true, unit: true, priceCents: true, vatRate: true, interval: true } }),
  ]);
  return {
    clients: clients.map((c) => ({ value: c.id, label: c.name })), staff: staff.map((s) => ({ value: s.id, label: s.name })),
    services: services.map((s) => ({ ...s, interval: s.interval as Interval })),
  };
}
export type ContractFormOptions = Awaited<ReturnType<typeof contractFormOptions>>;

/** Alles voor de contractpagina. */
export async function contractDetail(u: CurrentUser, id: string) {
  const base = await findContractFor(u, id, "contracten.bekijken", "page");
  const [c, settings] = await Promise.all([
    db.contract.findUniqueOrThrow({
      where: { id: base.id },
      include: {
        client: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } },
        quote: { select: { id: true, number: true, title: true } },
        lines: { orderBy: { sortOrder: "asc" } }, deliverables: { orderBy: { sortOrder: "asc" } },
        recurringTasks: { orderBy: { sortOrder: "asc" }, include: { assignee: { select: { name: true } } } },
        events: { orderBy: { occurredAt: "desc" }, take: 30 },
        runs: { orderBy: { createdAt: "desc" }, take: 30 },
        files: { where: { deletedAt: null, uploadedAt: { not: null } }, orderBy: { uploadedAt: "desc" } },
        invoiceRequests: { orderBy: { createdAt: "desc" }, take: 12, select: { id: true, number: true, period: true, status: true, totalCents: true } },
        onboardings: { where: { deletedAt: null }, select: { id: true, title: true, status: true } },
      },
    }),
    db.companySettings.findUnique({ where: { id: "default" }, select: { contractReminderDays: true } }),
  ]);
  const today = todayAmsterdam();
  const totals = totalsOf(c.lines);
  const hours = c.includedHoursMonthly || c.status !== "DRAFT" ? await contractHours(c, today) : [];
  return {
    contract: c, totals, hours,
    signal: contractSignal({ ...c, status: c.status as ContractStatusKey }, today, settings?.contractReminderDays ?? 60),
    noticePreview: c.status === "ACTIVE" ? noticeEffective(c, today) : null,
    today: isoDate(today),
  };
}
