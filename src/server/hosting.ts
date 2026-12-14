import "server-only";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatCents, formatDate, formatDateLong, parseEuroToCents } from "@/lib/format";
import {
  HOSTING_KIND, HOSTING_KIND_KEYS, HOSTING_STATUS, HOSTING_STATUS_KEYS, INTERVAL, INTERVAL_KEYS, RUNNING, addInterval, checkState, monthlyCents,
  normalizeDomain, parseHostingCsv, renewalState, type CheckState, type HostingKindKey, type HostingStatusKey, type IntervalKey,
} from "@/lib/hosting";
import { type Permission } from "@/lib/permissions";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import { domainOf } from "@/lib/websites";
import { ForbiddenError, can, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { emailNotifications, notify } from "@/server/notifications";
import { checkDomain } from "@/server/hosting-check";

const BASE = "/werkplekken/hosting";
export const hostingLink = (id: string) => `${BASE}/${id}`;
const DAY = 86_400_000;
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ongeldige datum");
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const optText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
const STAFF: Prisma.UserWhereInput = { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } };
const LIVE_WHERE: Prisma.HostingAssetWhereInput = { deletedAt: null, OR: [{ clientId: null }, { client: { deletedAt: null } }] };
export const canFinance = (u: CurrentUser) => can(u, "financien.bekijken");

// ───────────────────────── Bereik ─────────────────────────

/** Alles, of: waar je verantwoordelijk voor bent of die je hebt aangemaakt, plus alles van klanten binnen je bereik. Interne posten alleen bij "alles" of als je erbij betrokken bent. */
export async function hostingScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.HostingAssetWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.HostingAssetWhereInput[] = [{ assigneeId: u.id }, { createdById: u.id }];
  if (s === "eigen") return { OR: own };
  const cw = await clientScopeWhere(u, p);
  return { OR: [...own, ...(cw ? [{ clientId: { not: null }, client: cw }] : [])] };
}

export async function findAssetFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await hostingScopeWhere(u, p);
  const a = where ? await db.hostingAsset.findFirst({ where: { AND: [{ id }, LIVE_WHERE, where] }, include: { client: { select: { id: true, name: true } } } }) : null;
  if (!a) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return a;
}

async function log(tx: Prisma.TransactionClient, assetId: string, actor: { id: string; name: string } | null, summary: string) {
  await tx.hostingEvent.create({ data: { assetId, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}
const titleOf = (a: { kind: string; name: string }) => (a.kind === "DOMAIN" ? a.name : `${HOSTING_KIND[a.kind as HostingKindKey].label} ${a.name}`);

// ───────────────────────── Invoer ─────────────────────────

const money = z.string().trim().max(20).nullable().optional().transform((v, ctx) => {
  if (!v) return null;
  const c = parseEuroToCents(v);
  if (c === null || c < 0) { ctx.addIssue({ code: "custom", message: "Ongeldig bedrag (bijv. 12,50)" }); return z.NEVER; }
  return c;
});

export const assetSchema = z.object({
  kind: z.enum(HOSTING_KIND_KEYS as [HostingKindKey, ...HostingKindKey[]]),
  name: z.string().trim().min(1, "Vul een naam in").max(200),
  status: z.enum(HOSTING_STATUS_KEYS as [HostingStatusKey, ...HostingStatusKey[]]).default("ACTIVE"),
  clientId: z.string().nullable().optional().transform((v) => v || null),
  websiteId: z.string().nullable().optional().transform((v) => v || null),
  parentId: z.string().nullable().optional().transform((v) => v || null),
  provider: optText(80),
  plan: optText(120),
  startDate: dateStr.nullable().optional().transform((v) => v || null),
  renewalDate: dateStr.nullable().optional().transform((v) => v || null),
  interval: z.enum(INTERVAL_KEYS as [IntervalKey, ...IntervalKey[]]).default("YEARLY"),
  autoRenew: z.boolean().default(true),
  autoInvoice: z.boolean().default(false),
  reminderDays: z.coerce.number().int().min(0, "Minimaal 0 dagen").max(365, "Maximaal 365 dagen").default(30),
  cost: money,
  price: money,
  assigneeId: z.string().nullable().optional().transform((v) => v || null),
  notes: optText(4000),
  checkEnabled: z.boolean().default(false),
}).superRefine((v, ctx) => {
  if (v.kind === "DOMAIN" && !normalizeDomain(v.name)) ctx.addIssue({ code: "custom", path: ["name"], message: "Ongeldige domeinnaam (bijv. voorbeeld.nl)" });
  if (v.autoInvoice && !v.clientId) ctx.addIssue({ code: "custom", path: ["autoInvoice"], message: "Alleen bij een klant" });
  if (v.autoInvoice && v.interval === "ONCE") ctx.addIssue({ code: "custom", path: ["autoInvoice"], message: "Niet bij eenmalige posten" });
  if (v.interval !== "ONCE" && v.status !== "ENDED" && !v.renewalDate) ctx.addIssue({ code: "custom", path: ["renewalDate"], message: "Vul de verlengdatum in" });
  if (v.startDate && v.renewalDate && v.renewalDate < v.startDate) ctx.addIssue({ code: "custom", path: ["renewalDate"], message: "Ligt vóór de startdatum" });
});
export type AssetInput = z.infer<typeof assetSchema>;

async function validateRefs(actor: CurrentUser, v: AssetInput, selfId: string | null, finance: boolean) {
  if (v.clientId) {
    const cw = await clientScopeWhere(actor, "klanten.bekijken");
    const c = cw ? await db.client.findFirst({ where: { AND: [{ id: v.clientId, deletedAt: null }, cw] }, select: { id: true } }) : null;
    if (!c) throw new UserFacingError("Kies een klant binnen je bereik.");
  }
  if (v.websiteId) {
    const w = await db.clientWebsite.findFirst({ where: { id: v.websiteId, deletedAt: null }, select: { clientId: true } });
    if (!w || w.clientId !== v.clientId) throw new UserFacingError("De website hoort niet bij deze klant.");
  }
  if (v.parentId) {
    if (v.parentId === selfId) throw new UserFacingError("Een post kan niet onder zichzelf vallen.");
    const where = await hostingScopeWhere(actor, "hosting.bekijken");
    const p = where ? await db.hostingAsset.findFirst({ where: { AND: [{ id: v.parentId }, LIVE_WHERE, where] }, select: { parentId: true, clientId: true } }) : null;
    if (!p) throw new UserFacingError("Kies een bestaande hosting of domein.");
    if (selfId && p.parentId === selfId) throw new UserFacingError("Deze koppeling zou rondlopen.");
    if (p.clientId && v.clientId && p.clientId !== v.clientId) throw new UserFacingError("De gekoppelde hosting hoort bij een andere klant.");
  }
  if (v.assigneeId && !(await db.user.count({ where: { id: v.assigneeId, ...STAFF } }))) throw new UserFacingError("Kies een bestaande collega.");
  if (v.kind === "DOMAIN") {
    const name = normalizeDomain(v.name)!;
    const dup = await db.hostingAsset.findFirst({ where: { kind: "DOMAIN", name, deletedAt: null, status: { not: "ENDED" }, ...(selfId ? { id: { not: selfId } } : {}) }, select: { id: true } });
    if (dup) throw new UserFacingError(`${name} staat al in de inventaris.`);
  }
  if (!finance && v.cost !== null && v.cost !== undefined) throw new ForbiddenError();
}

function assetData(v: AssetInput) {
  return {
    kind: v.kind, name: v.kind === "DOMAIN" ? normalizeDomain(v.name)! : v.name, status: v.status, clientId: v.clientId, websiteId: v.websiteId, parentId: v.parentId,
    provider: v.provider, plan: v.plan, startDate: v.startDate ? day(v.startDate) : null, renewalDate: v.interval === "ONCE" && !v.renewalDate ? null : v.renewalDate ? day(v.renewalDate) : null,
    interval: v.interval, autoRenew: v.interval === "ONCE" ? false : v.autoRenew, autoInvoice: v.autoInvoice, reminderDays: v.reminderDays, priceCents: v.price,
    assigneeId: v.assigneeId, notes: v.notes, checkEnabled: v.kind === "DOMAIN" ? v.checkEnabled : false,
  };
}

export async function createAsset(actor: CurrentUser, v: AssetInput) {
  const finance = canFinance(actor);
  await validateRefs(actor, v, null, finance);
  const data = assetData(v);
  const a = await db.$transaction(async (tx) => {
    const a = await tx.hostingAsset.create({ data: { ...data, costCents: finance ? v.cost : null, createdById: actor.id } });
    await log(tx, a.id, actor, `${HOSTING_KIND[v.kind].label} toegevoegd`);
    if (a.clientId) await tx.clientEvent.create({ data: { clientId: a.clientId, type: "hosting.added", summary: `${titleOf(a)} toegevoegd aan hosting & domeinen`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "hosting.create", entityType: "hosting", entityId: a.id, actor, summary: `${titleOf(a)} toegevoegd` }, tx);
    return a;
  });
  if (a.assigneeId && a.assigneeId !== actor.id) await emailNotifications(await notify([{ userId: a.assigneeId, type: "hosting.assigned", title: `Je bent verantwoordelijk voor ${titleOf(a)}`, href: hostingLink(a.id), actorId: actor.id }]));
  return a;
}

export async function updateAsset(actor: CurrentUser, id: string, v: AssetInput) {
  const a = await findAssetFor(actor, id, "hosting.bewerken");
  const finance = canFinance(actor);
  if (!finance) v = { ...v, cost: null };
  await validateRefs(actor, v, id, finance);
  const data = assetData(v);
  const changes: string[] = [];
  if (a.status !== data.status) changes.push(`status ${HOSTING_STATUS[a.status].label} → ${HOSTING_STATUS[data.status].label}`);
  if ((a.renewalDate?.getTime() ?? 0) !== (data.renewalDate?.getTime() ?? 0)) changes.push(`verlengdatum ${data.renewalDate ? formatDate(data.renewalDate) : "leeg"}`);
  if (a.priceCents !== data.priceCents) changes.push(`verkoopprijs ${data.priceCents !== null ? formatCents(data.priceCents) : "leeg"}`);
  if (finance && a.costCents !== v.cost) changes.push("inkoopprijs");
  if (a.clientId !== data.clientId) changes.push("klant");
  if (a.provider !== data.provider) changes.push(`leverancier ${data.provider ?? "leeg"}`);
  await db.$transaction(async (tx) => {
    await tx.hostingAsset.update({
      where: { id },
      data: {
        ...data, ...(finance ? { costCents: v.cost } : {}),
        // Nieuwe verlengdatum → nieuwe herinnering mogelijk; controle uit → status wissen
        ...(a.renewalDate?.getTime() !== data.renewalDate?.getTime() ? { reminderTaskFor: null } : {}),
        ...(!data.checkEnabled ? { alertState: null } : {}),
      },
    });
    await log(tx, id, actor, changes.length ? `Gewijzigd: ${changes.join(", ")}` : "Gegevens bijgewerkt");
  });
}

export async function deleteAsset(actor: CurrentUser, id: string) {
  const a = await findAssetFor(actor, id, "hosting.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.hostingAsset.update({ where: { id }, data: { deletedAt: new Date() } });
    await log(tx, id, actor, "Naar de prullenbak verplaatst");
    await writeAudit({ action: "hosting.delete", entityType: "hosting", entityId: id, actor, summary: `${titleOf(a)} naar de prullenbak` }, tx);
  });
}

/** Opzeggen: loopt door tot de verlengdatum en stopt dan (dagelijkse controle zet hem op Beëindigd). */
export async function setAssetStatus(actor: CurrentUser, id: string, status: "ACTIVE" | "CANCELLED" | "ENDED") {
  const a = await findAssetFor(actor, id, "hosting.bewerken");
  if (a.status === status) return;
  await db.$transaction(async (tx) => {
    await tx.hostingAsset.update({ where: { id }, data: { status } });
    const what = status === "CANCELLED" ? `Opgezegd${a.renewalDate ? `; loopt tot ${formatDateLong(a.renewalDate)}` : ""}` : status === "ENDED" ? "Beëindigd" : "Weer actief";
    await log(tx, id, actor, what);
    if (a.clientId) await tx.clientEvent.create({ data: { clientId: a.clientId, type: "hosting.status", summary: `${titleOf(a)}: ${what.toLowerCase()}`, actorId: actor.id, actorLabel: actor.name } });
  });
}

// ───────────────────────── Verlengen en factureren ─────────────────────────

async function createInvoice(tx: Prisma.TransactionClient, a: { id: string; kind: string; name: string; clientId: string | null; priceCents: number | null; interval: string }, from: Date, to: Date, actorId: string | null) {
  if (!a.clientId || !a.priceCents) return null;
  const until = new Date(to.getTime() - DAY);
  const desc = `${HOSTING_KIND[a.kind as HostingKindKey].label} ${a.name} (${formatDate(from)} t/m ${formatDate(until)})`;
  const req = await tx.invoiceRequest.create({
    data: {
      clientId: a.clientId, hostingAssetId: a.id, period: isoDay(from).slice(0, 7), totalCents: a.priceCents, createdById: actorId,
      note: `Verlenging ${desc}`, lines: { create: [{ description: desc, quantity: 1, unitPriceCents: a.priceCents, amountCents: a.priceCents, vatRate: 21, sortOrder: 0 }] },
    },
  });
  return req;
}
const fCode = (n: number) => `F-${String(n).padStart(4, "0")}`;

/**
 * Verlenging vastleggen: verlengdatum één periode verder, eventueel met facturatieverzoek.
 * Werkt alleen als de verlengdatum nog dezelfde is als op het scherm (`expected`), zodat dubbel klikken of gelijktijdig verlengen niets dubbel doet.
 */
export async function recordRenewal(actor: CurrentUser, id: string, expected: string, invoice: boolean) {
  const a = await findAssetFor(actor, id, "hosting.bewerken");
  if (a.status === "ENDED" || a.status === "CANCELLED") throw new UserFacingError("Een opgezegde of beëindigde post kun je niet verlengen. Zet hem eerst weer op actief.");
  if (!a.renewalDate || a.interval === "ONCE") throw new UserFacingError("Deze post heeft geen verlengdatum.");
  if (isoDay(a.renewalDate) !== expected) throw new UserFacingError("De verlengdatum is intussen gewijzigd. Vernieuw de pagina.");
  if (invoice && (!a.clientId || !a.priceCents)) throw new UserFacingError("Een facturatieverzoek kan alleen bij een klant met een verkoopprijs.");
  const next = addInterval(a.renewalDate, a.interval as IntervalKey)!;
  return db.$transaction(async (tx) => {
    const claim = await tx.hostingAsset.updateMany({ where: { id, renewalDate: a.renewalDate }, data: { renewalDate: next, reminderTaskFor: null, status: "ACTIVE" } });
    if (!claim.count) throw new UserFacingError("De verlengdatum is intussen gewijzigd. Vernieuw de pagina.");
    const req = invoice ? await createInvoice(tx, a, a.renewalDate!, next, actor.id) : null;
    await log(tx, id, actor, `Verlengd tot ${formatDateLong(next)}${req ? `; facturatieverzoek ${fCode(req.number)} (${formatCents(req.totalCents)})` : ""}`);
    return { next: isoDay(next), invoice: req ? fCode(req.number) : null };
  });
}

// ───────────────────────── Controle (SSL en bereikbaarheid) ─────────────────────────

async function storeCheck(a: { id: string; name: string; assigneeId: string | null; createdById: string | null; alertState: string | null; checkEnabled: boolean }, actor: { id: string; name: string } | null) {
  const r = await checkDomain(a.name);
  const now = new Date();
  const state = checkState({ checkEnabled: true, checkedAt: now, reachable: r.reachable, sslValidTo: r.sslValidTo, checkError: r.error }, now);
  const alert = state === "warning" || state === "error" ? state : null;
  await db.$transaction(async (tx) => {
    await tx.hostingAsset.update({
      where: { id: a.id },
      data: { checkedAt: now, reachable: r.reachable, httpStatus: r.httpStatus, responseMs: r.responseMs, sslValidTo: r.sslValidTo, sslIssuer: r.sslIssuer, checkError: r.error, alertState: alert },
    });
    if (alert !== a.alertState) {
      await log(tx, a.id, actor, alert ? `Controle: ${r.error ?? `SSL-certificaat verloopt op ${formatDateLong(r.sslValidTo!)}`}` : "Controle weer in orde");
    }
  });
  // Melding bij een nieuw probleem (niet bij elke dagelijkse herhaling)
  const to = a.assigneeId ?? a.createdById;
  if (alert && alert !== a.alertState && to) {
    const body = r.error ?? (r.sslValidTo ? `SSL-certificaat verloopt op ${formatDateLong(r.sslValidTo)}` : null);
    await emailNotifications(await notify([{ userId: to, type: "hosting.alert", title: `Probleem met ${a.name}`, body, href: hostingLink(a.id), dedupeKey: `hosting.alert:${a.id}:${alert}:${isoDay(now)}` }]));
  }
  return { state, ...r };
}

export async function runCheck(actor: CurrentUser, id: string) {
  const a = await findAssetFor(actor, id, "hosting.bewerken");
  if (a.kind !== "DOMAIN") throw new UserFacingError("Alleen domeinen worden gecontroleerd.");
  if (!a.checkEnabled) await db.hostingAsset.update({ where: { id }, data: { checkEnabled: true } });
  return storeCheck(a, actor);
}

// ───────────────────────── Dagelijks ─────────────────────────

type RemindSource = Prisma.HostingAssetGetPayload<{ include: { client: { select: { name: true } } } }>;
/** Herinneringstaak voor één verlengdatum (claim op reminderTaskFor; nooit dubbel). */
async function remind(a: RemindSource, due: Date) {
  const assigneeId = a.assigneeId ?? a.createdById;
  const created = await db.$transaction(async (tx) => {
    const claim = await tx.hostingAsset.updateMany({ where: { id: a.id, renewalDate: due, OR: [{ reminderTaskFor: null }, { reminderTaskFor: { not: due } }] }, data: { reminderTaskFor: due } });
    if (!claim.count) return null;
    const what = a.autoRenew ? "wordt automatisch verlengd" : "moet worden verlengd of opgezegd";
    const t = await tx.task.create({
      data: {
        title: `Verlenging ${titleOf(a)}`, kind: a.clientId ? "CLIENT" : "INTERNAL", clientId: a.clientId, assigneeId, dueDate: due,
        description: `${titleOf(a)}${a.provider ? ` (${a.provider})` : ""} ${what} op ${formatDateLong(due)}. Controleer of dit nog klopt en zeg zo nodig op. ${hostingLink(a.id)}`,
      },
    });
    await tx.taskEvent.create({ data: { taskId: t.id, type: "created", summary: `Automatisch aangemaakt: verlenging ${titleOf(a)}`, actorLabel: "Systeem" } });
    await log(tx, a.id, null, `Herinneringstaak aangemaakt voor de verlenging op ${formatDateLong(due)}`);
    return t;
  });
  if (created && assigneeId) await emailNotifications(await notify([{ userId: assigneeId, type: "task.assigned", title: `Nieuwe taak: ${created.title}`, body: a.client?.name ?? "Intern", href: `/taken/${created.id}` }]));
  return !!created;
}

/**
 * Dagelijks (cron), veilig om te herhalen:
 * - herinnering: taak voor de verantwoordelijke `reminderDays` voor de verlengdatum (één per verlengdatum);
 * - verlengdatum voorbij: automatisch verlengen (+ facturatieverzoek als dat aanstaat), opgezegd → beëindigd;
 * - domeincontrole (SSL en bereikbaarheid) voor maximaal 40 domeinen die meer dan 20 uur niet zijn gecontroleerd.
 */
export async function dailyHosting(today = todayAmsterdam()) {
  const res = { tasks: 0, renewed: 0, invoices: 0, ended: 0, checked: 0 };
  const running = await db.hostingAsset.findMany({
    where: { ...LIVE_WHERE, status: { in: RUNNING }, renewalDate: { not: null } },
    include: { client: { select: { name: true } } },
  });
  for (const a of running) {
    let due = a.renewalDate!;
    try {
      if (due < today) {
        if (a.status === "CANCELLED") {
          const r = await db.$transaction(async (tx) => {
            const c = await tx.hostingAsset.updateMany({ where: { id: a.id, status: "CANCELLED" }, data: { status: "ENDED" } });
            if (c.count) await log(tx, a.id, null, `Beëindigd na opzegging (${formatDateLong(due)})`);
            return c.count;
          });
          res.ended += r;
          continue;
        }
        if (a.status === "ACTIVE" && a.autoRenew && a.interval !== "ONCE") {
          // Inhalen als er meerdere periodes gemist zijn (max. 24), elke periode apart gefactureerd
          let from = due;
          for (let i = 0; i < 24 && from < today; i++) {
            const to = addInterval(from, a.interval as IntervalKey)!;
            const done = await db.$transaction(async (tx) => {
              const claim = await tx.hostingAsset.updateMany({ where: { id: a.id, renewalDate: from, status: "ACTIVE" }, data: { renewalDate: to, reminderTaskFor: null } });
              if (!claim.count) return null;
              const req = a.autoInvoice ? await createInvoice(tx, a, from, to, null) : null;
              await log(tx, a.id, null, `Automatisch verlengd tot ${formatDateLong(to)}${req ? `; facturatieverzoek ${fCode(req.number)} (${formatCents(req.totalCents)})` : ""}`);
              return { req };
            });
            if (!done) break;
            res.renewed++;
            if (done.req) res.invoices++;
            from = to;
          }
          if (from === due) continue; // iemand anders was ons voor
          due = from; // herinnering hieronder rekent met de nieuwe datum
        }
      }
      // Herinnering (ook als de datum voorbij is en er niet automatisch verlengd wordt)
      if (a.status !== "ACTIVE" && a.status !== "PENDING") continue;
      if (due.getTime() - today.getTime() > a.reminderDays * DAY) continue;
      if (a.reminderTaskFor && a.reminderTaskFor.getTime() === due.getTime()) continue;
      if (await remind(a, due)) res.tasks++;
    } catch (e) { console.error("Hosting dagelijks mislukt", a.id, e); }
  }

  // Domeincontroles
  const stale = new Date(Date.now() - 20 * 3600_000);
  const toCheck = await db.hostingAsset.findMany({
    where: { ...LIVE_WHERE, kind: "DOMAIN", checkEnabled: true, status: { in: ["ACTIVE", "CANCELLED"] }, OR: [{ checkedAt: null }, { checkedAt: { lt: stale } }] },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } }, take: 40,
  });
  const queue = [...toCheck];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let a = queue.shift(); a; a = queue.shift()) {
      try { await storeCheck(a, null); res.checked++; } catch (e) { console.error("Domeincontrole mislukt", a.id, e); }
    }
  }));
  return res;
}

// ───────────────────────── CSV-import ─────────────────────────

export async function importHostingCsv(actor: CurrentUser, text: string) {
  const parsed = parseHostingCsv(text);
  if (parsed.rows.length > 1000) throw new UserFacingError("Maximaal 1000 regels per import.");
  const finance = canFinance(actor);
  const cw = await clientScopeWhere(actor, "klanten.bekijken");
  const clients = cw ? await db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, select: { id: true, name: true } }) : [];
  const byName = new Map(clients.map((c) => [c.name.trim().toLowerCase(), c.id]));
  const errors = [...parsed.errors];
  let created = 0;
  for (const r of parsed.rows) {
    const clientId = r.client ? byName.get(r.client.trim().toLowerCase()) : null;
    if (r.client && !clientId) { errors.push({ line: r.line, message: `Klant "${r.client}" niet gevonden (naam moet exact overeenkomen).` }); continue; }
    if (r.kind === "DOMAIN" && (await db.hostingAsset.count({ where: { kind: "DOMAIN", name: r.name, deletedAt: null, status: { not: "ENDED" } } }))) {
      errors.push({ line: r.line, message: `${r.name} staat al in de inventaris; overgeslagen.` }); continue;
    }
    if (r.interval !== "ONCE" && !r.renewalDate) { errors.push({ line: r.line, message: "Verlengdatum ontbreekt." }); continue; }
    await db.$transaction(async (tx) => {
      const a = await tx.hostingAsset.create({
        data: {
          kind: r.kind, name: r.name, clientId: clientId ?? null, provider: r.provider, plan: r.plan, startDate: r.startDate ? day(r.startDate) : null,
          renewalDate: r.renewalDate ? day(r.renewalDate) : null, interval: r.interval, autoRenew: r.interval !== "ONCE" && r.autoRenew,
          costCents: finance ? r.costCents : null, priceCents: r.priceCents, notes: r.notes, checkEnabled: r.kind === "DOMAIN", createdById: actor.id,
        },
      });
      await log(tx, a.id, actor, "Geïmporteerd uit CSV");
    });
    created++;
  }
  await writeAudit({ action: "hosting.import", entityType: "hosting", actor, summary: `CSV-import hosting & domeinen: ${created} toegevoegd, ${errors.length} overgeslagen` });
  return { created, errors: errors.sort((a, b) => a.line - b.line).slice(0, 100), unknown: parsed.unknown, costIgnored: !finance && parsed.rows.some((r) => r.costCents !== null) };
}

// ───────────────────────── Overzichten ─────────────────────────

const ROW_INCLUDE = {
  client: { select: { id: true, name: true } },
  website: { select: { id: true, url: true } },
  parent: { select: { id: true, name: true, kind: true } },
  assignee: { select: { id: true, name: true } },
} satisfies Prisma.HostingAssetInclude;
type RowSource = Prisma.HostingAssetGetPayload<{ include: typeof ROW_INCLUDE }>;

function toRow(a: RowSource, today: Date, now: Date, finance: boolean) {
  const interval = a.interval as IntervalKey;
  const status = a.status as HostingStatusKey;
  const running = RUNNING.includes(status);
  return {
    id: a.id, kind: a.kind as HostingKindKey, name: a.name, title: titleOf(a), status, client: a.client, provider: a.provider, plan: a.plan,
    website: a.website ? { id: a.website.id, domain: domainOf(a.website.url) } : null,
    parent: a.parent ? { id: a.parent.id, title: titleOf(a.parent) } : null,
    assignee: a.assignee, interval, autoRenew: a.autoRenew, autoInvoice: a.autoInvoice, reminderDays: a.reminderDays,
    startDate: a.startDate ? isoDay(a.startDate) : null, renewalDate: a.renewalDate ? isoDay(a.renewalDate) : null,
    renewalState: renewalState(a.renewalDate, status, a.reminderDays, today),
    priceCents: a.priceCents, costCents: finance ? a.costCents : null,
    monthlyPrice: running ? monthlyCents(a.priceCents, interval) : 0,
    monthlyCost: finance && running ? monthlyCents(a.costCents, interval) : 0,
    checkEnabled: a.checkEnabled, checkState: checkState(a, now) as CheckState, checkedAt: a.checkedAt?.toISOString() ?? null,
    sslValidTo: a.sslValidTo?.toISOString() ?? null, sslIssuer: a.sslIssuer, httpStatus: a.httpStatus, responseMs: a.responseMs, reachable: a.reachable, checkError: a.checkError,
    notes: a.notes,
  };
}
export type HostingRow = ReturnType<typeof toRow>;

export type HostingFilters = { q?: string; kind?: string; status?: string; provider?: string; clientId?: string; mine?: boolean; signal?: string };

export async function listAssets(u: CurrentUser, f: HostingFilters = {}) {
  const where = await hostingScopeWhere(u, "hosting.bekijken");
  if (!where) return [];
  const and: Prisma.HostingAssetWhereInput[] = [LIVE_WHERE, where];
  if (f.kind && (HOSTING_KIND_KEYS as string[]).includes(f.kind)) and.push({ kind: f.kind as HostingKindKey });
  if (f.status === "alle") { /* alles */ } else if (f.status && (HOSTING_STATUS_KEYS as string[]).includes(f.status)) and.push({ status: f.status as HostingStatusKey });
  else and.push({ status: { in: RUNNING } });
  if (f.provider) and.push({ provider: f.provider });
  if (f.clientId === "intern") and.push({ clientId: null });
  else if (f.clientId) and.push({ clientId: f.clientId });
  if (f.mine) and.push({ assigneeId: u.id });
  if (f.q?.trim()) {
    const q = f.q.trim().slice(0, 120);
    and.push({ OR: [{ name: { contains: q, mode: "insensitive" } }, { plan: { contains: q, mode: "insensitive" } }, { provider: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }] });
  }
  const rows = await db.hostingAsset.findMany({ where: { AND: and }, include: ROW_INCLUDE, orderBy: [{ renewalDate: { sort: "asc", nulls: "last" } }, { name: "asc" }], take: 1000 });
  const today = todayAmsterdam(), now = new Date(), finance = canFinance(u);
  let list = rows.map((a) => toRow(a, today, now, finance));
  if (f.signal === "verlenging") list = list.filter((r) => r.renewalState === "soon" || r.renewalState === "overdue");
  if (f.signal === "controle") list = list.filter((r) => r.checkState === "warning" || r.checkState === "error");
  return list;
}

export async function hostingDashboard(u: CurrentUser) {
  const rows = await listAssets(u, {});
  const sum = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0));
  const finance = canFinance(u);
  return {
    finance,
    counts: {
      active: rows.length,
      domains: rows.filter((r) => r.kind === "DOMAIN").length,
      renewSoon: rows.filter((r) => r.renewalState === "soon").length,
      overdue: rows.filter((r) => r.renewalState === "overdue").length,
      problems: rows.filter((r) => r.checkState === "error" || r.checkState === "warning").length,
    },
    monthlyPrice: sum(rows.map((r) => r.monthlyPrice)),
    monthlyCost: finance ? sum(rows.map((r) => r.monthlyCost)) : null,
  };
}

/** Verlengingen in de komende `days` dagen plus alles wat over datum is. */
export async function upcomingRenewals(u: CurrentUser, days = 90) {
  const rows = await listAssets(u, {});
  const today = todayAmsterdam();
  const horizon = isoDay(new Date(today.getTime() + days * DAY));
  return rows.filter((r) => r.renewalDate && r.renewalDate <= horizon && r.interval !== "ONCE").sort((a, b) => a.renewalDate!.localeCompare(b.renewalDate!));
}

/** Winstgevendheid per klant (alleen met financien.bekijken): omzet en kosten per maand, marge. */
export async function profitByClient(u: CurrentUser) {
  if (!canFinance(u)) throw new ForbiddenError();
  const rows = await listAssets(u, {});
  const map = new Map<string, { clientId: string | null; name: string; items: number; domains: number; price: number; cost: number; missingCost: number; missingPrice: number }>();
  for (const r of rows) {
    const key = r.client?.id ?? "intern";
    const e = map.get(key) ?? { clientId: r.client?.id ?? null, name: r.client?.name ?? "Intern (eigen kosten)", items: 0, domains: 0, price: 0, cost: 0, missingCost: 0, missingPrice: 0 };
    e.items++;
    if (r.kind === "DOMAIN") e.domains++;
    e.price += r.monthlyPrice;
    e.cost += r.monthlyCost;
    if (r.interval !== "ONCE" && r.costCents === null) e.missingCost++;
    if (r.interval !== "ONCE" && r.client && r.priceCents === null) e.missingPrice++;
    map.set(key, e);
  }
  return [...map.values()].map((e) => ({ ...e, price: Math.round(e.price), cost: Math.round(e.cost), margin: Math.round(e.price - e.cost) }))
    .sort((a, b) => (a.clientId === null ? 1 : b.clientId === null ? -1 : b.margin - a.margin));
}

export async function assetDetail(u: CurrentUser, id: string) {
  await findAssetFor(u, id, "hosting.bekijken", "page");
  const a = await db.hostingAsset.findUniqueOrThrow({
    where: { id },
    include: { ...ROW_INCLUDE, events: { orderBy: { createdAt: "desc" }, take: 100 }, invoiceRequests: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, number: true, totalCents: true, status: true, period: true } } },
  });
  const where = await hostingScopeWhere(u, "hosting.bekijken");
  const children = await db.hostingAsset.findMany({ where: { AND: [{ parentId: id }, LIVE_WHERE, where ?? { id: "-" }] }, include: ROW_INCLUDE, orderBy: { name: "asc" } });
  const today = todayAmsterdam(), now = new Date(), finance = canFinance(u);
  const editScope = await hostingScopeWhere(u, "hosting.bewerken");
  const delScope = await hostingScopeWhere(u, "hosting.verwijderen");
  const inScope = async (w: Prisma.HostingAssetWhereInput | null) => !!w && !!(await db.hostingAsset.count({ where: { AND: [{ id }, w] } }));
  return {
    ...toRow(a, today, now, finance),
    clientId: a.clientId, websiteId: a.websiteId, parentId: a.parentId, assigneeId: a.assigneeId,
    children: children.map((c) => toRow(c, today, now, finance)),
    events: a.events.map((e) => ({ id: e.id, summary: e.summary, by: e.actorLabel, at: e.createdAt.toISOString() })),
    invoices: a.invoiceRequests.map((r) => ({ id: r.id, code: fCode(r.number), totalCents: r.totalCents, status: r.status, period: r.period })),
    finance,
    can: { edit: await inScope(editScope), delete: await inScope(delScope) },
  };
}
export type AssetDetail = Awaited<ReturnType<typeof assetDetail>>;

export async function hostingFormOptions(u: CurrentUser) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const where = await hostingScopeWhere(u, "hosting.bekijken");
  const [clients, websites, parents, staff, providers] = await Promise.all([
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.clientWebsite.findMany({ where: { deletedAt: null }, orderBy: { url: "asc" }, select: { id: true, url: true, clientId: true } }),
    where ? db.hostingAsset.findMany({ where: { AND: [LIVE_WHERE, where, { kind: { in: ["HOSTING", "DOMAIN"] }, status: { not: "ENDED" } }] }, orderBy: { name: "asc" }, select: { id: true, name: true, kind: true, clientId: true } }) : [],
    db.user.findMany({ where: STAFF, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.hostingAsset.findMany({ where: { provider: { not: null }, deletedAt: null }, distinct: ["provider"], select: { provider: true } }),
  ]);
  return {
    clients, staff, finance: canFinance(u),
    websites: websites.map((w) => ({ id: w.id, domain: domainOf(w.url), clientId: w.clientId })),
    parents: parents.map((p) => ({ id: p.id, title: titleOf(p), kind: p.kind as HostingKindKey, clientId: p.clientId })),
    providers: providers.map((p) => p.provider!).sort((a, b) => a.localeCompare(b)),
  };
}

/** Voor de klantkaart en de websitekaart. */
export async function clientHosting(u: CurrentUser, clientId: string) {
  return listAssets(u, { clientId, status: "alle" });
}
export async function websiteHosting(u: CurrentUser, websiteId: string) {
  const where = await hostingScopeWhere(u, "hosting.bekijken");
  if (!where) return [];
  const rows = await db.hostingAsset.findMany({ where: { AND: [LIVE_WHERE, where, { websiteId, status: { not: "ENDED" } }] }, include: ROW_INCLUDE, orderBy: { kind: "asc" } });
  const today = todayAmsterdam(), now = new Date(), finance = canFinance(u);
  return rows.map((a) => toRow(a, today, now, finance));
}

export { INTERVAL };
