import "server-only";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { normalizeUrl } from "@/lib/clients";
import { formatDateLong } from "@/lib/format";
import { type Permission } from "@/lib/permissions";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import {
  BRIEFING_FIELDS, DEFAULT_MAINTENANCE_ITEMS, IN_PROGRESS, MAINTENANCE, PAGE_STATUS, PAGE_STATUS_KEYS, WEBSITE_STATUS, WEBSITE_STATUS_KEYS,
  domainOf, maintenanceState, parseSitemap, nextMaintenance, sitemapProgress, type MaintenanceKey, type PageStatusKey, type WebsiteStatusKey,
} from "@/lib/websites";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { newToken } from "@/server/auth/crypto";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { emailNotifications, notify } from "@/server/notifications";
import { objectSize, presignDownload, presignUpload, storageMode } from "@/server/storage";

const BASE = "/werkplekken/webdesign";
const link = (id: string) => `${BASE}/${id}`;
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ongeldige datum");
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const optText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
const STAFF: Prisma.UserWhereInput = { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } };

// ───────────────────────── Bereik ─────────────────────────

/**
 * Wie mag een website zien: alles, of websites waarbij je betrokken bent (verantwoordelijke, onderhoud, sitemappagina,
 * projectteam) en websites van klanten binnen het bereik van hetzelfde recht.
 */
export async function websiteScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.ClientWebsiteWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.ClientWebsiteWhereInput[] = [
    { leadId: u.id }, { createdById: u.id }, { maintenanceAssigneeId: u.id }, { pages: { some: { assigneeId: u.id } } },
    { project: { OR: [{ leadId: u.id }, { members: { some: { userId: u.id } } }] } },
  ];
  if (s === "eigen") return { OR: own.slice(0, 3) };
  const cw = await clientScopeWhere(u, p);
  const extra: Prisma.ClientWebsiteWhereInput[] = cw ? [{ client: cw }] : [];
  if (s === "vakgebied") {
    const me = await db.user.findUnique({ where: { id: u.id }, select: { disciplines: { select: { disciplineId: true } } } });
    const ids = me?.disciplines.map((d) => d.disciplineId) ?? [];
    if (ids.length) extra.push({ lead: { disciplines: { some: { disciplineId: { in: ids } } } } });
  }
  return { OR: [...own, ...extra] };
}

const LIVE_WHERE: Prisma.ClientWebsiteWhereInput = { deletedAt: null, client: { deletedAt: null } };

export async function findWebsiteFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await websiteScopeWhere(u, p);
  const w = where ? await db.clientWebsite.findFirst({ where: { AND: [{ id }, LIVE_WHERE, where] }, include: { client: { select: { id: true, name: true } } } }) : null;
  if (!w) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return w;
}

async function log(tx: Prisma.TransactionClient, websiteId: string, actor: { id: string; name: string } | null, summary: string) {
  await tx.websiteEvent.create({ data: { websiteId, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}
async function assertStaff(ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter(Boolean) as string[])];
  if (!list.length) return;
  if ((await db.user.count({ where: { id: { in: list }, ...STAFF } })) !== list.length) throw new UserFacingError("Kies een bestaande collega.");
}
async function assertClient(u: CurrentUser, clientId: string) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const c = cw ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, cw] }, select: { id: true, name: true } }) : null;
  if (!c) throw new UserFacingError("Kies een klant binnen je bereik.");
  return c;
}
async function assertProject(projectId: string | null | undefined, clientId: string) {
  if (!projectId) return null;
  const p = await db.project.findFirst({ where: { id: projectId, clientId, deletedAt: null }, select: { id: true } });
  if (!p) throw new UserFacingError("Het project hoort niet bij deze klant.");
  return p.id;
}

// ───────────────────────── Websites ─────────────────────────

const urlField = z.string().trim().min(1, "Vul een website in").max(300).transform((v, ctx) => {
  const u = normalizeUrl(v);
  if (!u) { ctx.addIssue({ code: "custom", message: "Ongeldige website (bijv. voorbeeld.nl)" }); return z.NEVER; }
  return u;
});
const optUrl = z.string().trim().max(300).nullable().optional().transform((v, ctx) => {
  if (!v) return null;
  const u = normalizeUrl(v);
  if (!u) { ctx.addIssue({ code: "custom", message: "Ongeldige URL" }); return z.NEVER; }
  return u;
});

export const websiteSchema = z.object({
  clientId: z.string().min(1, "Kies een klant"),
  url: urlField,
  label: optText(120),
  status: z.enum(WEBSITE_STATUS_KEYS as [WebsiteStatusKey, ...WebsiteStatusKey[]]),
  platform: optText(60),
  stagingUrl: optUrl,
  projectId: z.string().nullable().optional(),
  leadId: z.string().nullable().optional(),
  launchedAt: dateStr.nullable().optional(),
  notes: optText(4000),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  maintenance: z.enum(["NONE", "MONTHLY", "QUARTERLY", "YEARLY"]).default("NONE"),
  maintenanceAssigneeId: z.string().nullable().optional(),
  nextMaintenanceAt: dateStr.nullable().optional(),
  inPortfolio: z.boolean().default(false),
  portfolioText: optText(2000),
});
export type WebsiteInput = z.infer<typeof websiteSchema>;

function websiteData(v: WebsiteInput, projectId: string | null, prevNext?: Date | null) {
  const launched = v.launchedAt ? day(v.launchedAt) : v.status === "LIVE" ? todayAmsterdam() : null;
  let next = v.nextMaintenanceAt ? day(v.nextMaintenanceAt) : prevNext ?? null;
  if (v.maintenance === "NONE") next = null;
  else if (!next) next = nextMaintenance(v.maintenance, launched ?? todayAmsterdam());
  return {
    url: v.url, label: v.label, status: v.status, platform: v.platform, stagingUrl: v.stagingUrl, projectId, leadId: v.leadId ?? null,
    launchedAt: launched, notes: v.notes, tags: [...new Set(v.tags)], maintenance: v.maintenance, maintenanceAssigneeId: v.maintenanceAssigneeId ?? null,
    nextMaintenanceAt: next, inPortfolio: v.inPortfolio, portfolioText: v.portfolioText,
  };
}

export async function createWebsite(actor: CurrentUser, v: WebsiteInput) {
  const c = await assertClient(actor, v.clientId);
  const projectId = await assertProject(v.projectId, v.clientId);
  await assertStaff([v.leadId, v.maintenanceAssigneeId]);
  const w = await db.$transaction(async (tx) => {
    const w = await tx.clientWebsite.create({ data: { clientId: v.clientId, createdById: actor.id, ...websiteData(v, projectId) } });
    await log(tx, w.id, actor, `Website toegevoegd (${WEBSITE_STATUS[v.status].label})`);
    await tx.clientEvent.create({ data: { clientId: v.clientId, type: "website.added", summary: `Website ${v.url} toegevoegd in de werkplek Webdesign`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "website.create", entityType: "website", entityId: w.id, actor, summary: `Website ${domainOf(v.url)} toegevoegd voor ${c.name}` }, tx);
    return w;
  });
  await notifyAssigned(actor, w.id, w.url, [w.leadId, w.maintenanceAssigneeId]);
  return w;
}

export async function updateWebsite(actor: CurrentUser, id: string, v: WebsiteInput) {
  const w = await findWebsiteFor(actor, id, "webdesign.bewerken");
  if (v.clientId !== w.clientId) throw new UserFacingError("De klant van een website kun je niet wijzigen.");
  const projectId = await assertProject(v.projectId, w.clientId);
  await assertStaff([v.leadId, v.maintenanceAssigneeId]);
  const data = websiteData(v, projectId, v.maintenance === w.maintenance ? w.nextMaintenanceAt : null);
  if (w.launchedAt && !v.launchedAt) data.launchedAt = w.launchedAt;
  const changes: string[] = [];
  if (w.status !== v.status) changes.push(`status ${WEBSITE_STATUS[w.status].label} → ${WEBSITE_STATUS[v.status].label}`);
  if (w.url !== data.url) changes.push(`adres ${data.url}`);
  if (w.leadId !== data.leadId) changes.push("verantwoordelijke");
  if (w.maintenance !== v.maintenance) changes.push(`onderhoud ${MAINTENANCE[v.maintenance].toLowerCase()}`);
  if (w.inPortfolio !== v.inPortfolio) changes.push(v.inPortfolio ? "in portfolio" : "uit portfolio");
  await db.$transaction(async (tx) => {
    await tx.clientWebsite.update({ where: { id }, data });
    await log(tx, id, actor, changes.length ? `Gewijzigd: ${changes.join(", ")}` : "Gegevens bijgewerkt");
    if (w.status !== "LIVE" && v.status === "LIVE") {
      await tx.clientEvent.create({ data: { clientId: w.clientId, type: "website.live", summary: `Website ${domainOf(data.url)} is live`, actorId: actor.id, actorLabel: actor.name } });
    }
  });
  await notifyAssigned(actor, id, data.url, [data.leadId !== w.leadId ? data.leadId : null, data.maintenanceAssigneeId !== w.maintenanceAssigneeId ? data.maintenanceAssigneeId : null]);
}

async function notifyAssigned(actor: CurrentUser, id: string, url: string, ids: (string | null)[]) {
  const list = [...new Set(ids.filter((x): x is string => !!x && x !== actor.id))];
  if (list.length) await emailNotifications(await notify(list.map((userId) => ({ userId, type: "website.assigned" as const, title: `Je bent verantwoordelijk voor ${domainOf(url)}`, href: link(id), actorId: actor.id }))));
}

export async function deleteWebsite(actor: CurrentUser, id: string) {
  const w = await findWebsiteFor(actor, id, "webdesign.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.clientWebsite.update({ where: { id }, data: { deletedAt: new Date() } });
    await log(tx, id, actor, "Naar de prullenbak verplaatst");
    await tx.clientEvent.create({ data: { clientId: w.clientId, type: "website.removed", summary: `Website ${w.url} verwijderd`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "website.delete", entityType: "website", entityId: id, actor, summary: `Website ${domainOf(w.url)} naar de prullenbak` }, tx);
  });
}

// ───────────────────────── Briefing ─────────────────────────

export const briefingSchema = z.object(Object.fromEntries(BRIEFING_FIELDS.map((f) => [f.key, optText(6000)])) as Record<(typeof BRIEFING_FIELDS)[number]["key"], ReturnType<typeof optText>>)
  .extend({ finalize: z.boolean().default(false) });

export async function saveBriefing(actor: CurrentUser, id: string, v: z.infer<typeof briefingSchema>) {
  const w = await findWebsiteFor(actor, id, "webdesign.bewerken");
  const { finalize, ...fields } = v;
  const prev = await db.websiteBriefing.findUnique({ where: { websiteId: id } });
  await db.$transaction(async (tx) => {
    const data = { ...fields, updatedById: actor.id, finalizedAt: finalize ? (prev?.finalizedAt ?? new Date()) : null };
    await tx.websiteBriefing.upsert({ where: { websiteId: id }, create: { websiteId: id, ...data }, update: data });
    if (finalize && !prev?.finalizedAt) {
      await log(tx, id, actor, "Briefing definitief gemaakt");
      if (w.status === "PLANNED" || w.status === "BRIEFING") await tx.clientWebsite.update({ where: { id }, data: { status: "DESIGN" } });
    } else if (!prev) await log(tx, id, actor, "Briefing gestart");
    else if (!finalize && prev.finalizedAt) await log(tx, id, actor, "Briefing weer opengezet voor wijzigingen");
  });
}

// ───────────────────────── Sitemap ─────────────────────────

export const pageSchema = z.object({
  title: z.string().trim().min(1, "Geef de pagina een naam").max(120),
  path: optText(200),
  parentId: z.string().nullable().optional(),
  status: z.enum(PAGE_STATUS_KEYS as [PageStatusKey, ...PageStatusKey[]]).default("TODO"),
  assigneeId: z.string().nullable().optional(),
  note: optText(1000),
});
const MAX_PAGES = 300;

async function assertParent(websiteId: string, parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return null;
  const all = await db.websitePage.findMany({ where: { websiteId }, select: { id: true, parentId: true } });
  const byId = new Map(all.map((p) => [p.id, p.parentId]));
  if (!byId.has(parentId)) throw new UserFacingError("De bovenliggende pagina bestaat niet.");
  // geen kringverwijzing en maximaal 3 niveaus diep
  let cur: string | null | undefined = parentId, depth = 1;
  while (cur) { if (cur === selfId) throw new UserFacingError("Een pagina kan niet onder zichzelf hangen."); cur = byId.get(cur); depth++; }
  if (depth > 3) throw new UserFacingError("De sitemap kan maximaal 3 niveaus diep.");
  return parentId;
}

export async function addPage(actor: CurrentUser, websiteId: string, v: z.infer<typeof pageSchema>) {
  await findWebsiteFor(actor, websiteId, "webdesign.bewerken");
  await assertStaff([v.assigneeId]);
  if ((await db.websitePage.count({ where: { websiteId } })) >= MAX_PAGES) throw new UserFacingError(`Maximaal ${MAX_PAGES} pagina's per sitemap.`);
  const parentId = await assertParent(websiteId, v.parentId);
  const last = await db.websitePage.findFirst({ where: { websiteId, parentId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const p = await db.websitePage.create({ data: { websiteId, parentId, title: v.title, path: v.path, status: v.status, assigneeId: v.assigneeId ?? null, note: v.note, sortOrder: (last?.sortOrder ?? 0) + 10 } });
  if (p.assigneeId && p.assigneeId !== actor.id) await emailNotifications(await notify([{ userId: p.assigneeId, type: "website.assigned", title: `Pagina "${p.title}" aan jou toegewezen`, href: link(websiteId), actorId: actor.id }]));
  return p;
}

export async function updatePage(actor: CurrentUser, pageId: string, v: z.infer<typeof pageSchema>) {
  const p = await db.websitePage.findUnique({ where: { id: pageId } });
  if (!p) throw new UserFacingError("Deze pagina bestaat niet meer.");
  await findWebsiteFor(actor, p.websiteId, "webdesign.bewerken");
  await assertStaff([v.assigneeId]);
  const parentId = await assertParent(p.websiteId, v.parentId, p.id);
  await db.websitePage.update({ where: { id: pageId }, data: { title: v.title, path: v.path, status: v.status, assigneeId: v.assigneeId ?? null, note: v.note, parentId } });
  if (v.status !== p.status && v.status === "DONE") await db.websiteEvent.create({ data: { websiteId: p.websiteId, summary: `Pagina "${v.title}" klaar`, actorId: actor.id, actorLabel: actor.name } });
  if (v.assigneeId && v.assigneeId !== p.assigneeId && v.assigneeId !== actor.id) {
    await emailNotifications(await notify([{ userId: v.assigneeId, type: "website.assigned", title: `Pagina "${v.title}" aan jou toegewezen`, href: link(p.websiteId), actorId: actor.id }]));
  }
}

export async function setPageStatus(actor: CurrentUser, pageId: string, status: PageStatusKey) {
  if (!PAGE_STATUS_KEYS.includes(status)) throw new UserFacingError("Onbekende status.");
  const p = await db.websitePage.findUnique({ where: { id: pageId } });
  if (!p) throw new UserFacingError("Deze pagina bestaat niet meer.");
  await findWebsiteFor(actor, p.websiteId, "webdesign.bewerken");
  await db.websitePage.update({ where: { id: pageId }, data: { status } });
  if (status === "DONE" && p.status !== "DONE") await db.websiteEvent.create({ data: { websiteId: p.websiteId, summary: `Pagina "${p.title}" klaar`, actorId: actor.id, actorLabel: actor.name } });
}

export async function deletePage(actor: CurrentUser, pageId: string) {
  const p = await db.websitePage.findUnique({ where: { id: pageId }, include: { _count: { select: { children: true } } } });
  if (!p) return;
  await findWebsiteFor(actor, p.websiteId, "webdesign.bewerken");
  await db.websitePage.delete({ where: { id: pageId } }); // onderliggende pagina's gaan mee (cascade)
  await db.websiteEvent.create({ data: { websiteId: p.websiteId, summary: `Pagina "${p.title}" verwijderd${p._count.children ? " (met onderliggende pagina's)" : ""}`, actorId: actor.id, actorLabel: actor.name } });
}

export async function movePage(actor: CurrentUser, pageId: string, dir: "up" | "down") {
  const p = await db.websitePage.findUnique({ where: { id: pageId } });
  if (!p) return;
  await findWebsiteFor(actor, p.websiteId, "webdesign.bewerken");
  const siblings = await db.websitePage.findMany({ where: { websiteId: p.websiteId, parentId: p.parentId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const i = siblings.findIndex((s) => s.id === pageId), j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= siblings.length) return;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await db.$transaction(siblings.map((s, k) => db.websitePage.update({ where: { id: s.id }, data: { sortOrder: (k + 1) * 10 } })));
}

/**
 * Sitemap in één keer invoeren: één pagina per regel, inspringen (2 spaties of een tab) of streepjes voor subpagina's.
 * Bijv. "Home\nDiensten\n  Webdesign\n  SEO\nContact". Voegt toe aan de bestaande sitemap.
 */

export async function importSitemap(actor: CurrentUser, websiteId: string, text: string) {
  await findWebsiteFor(actor, websiteId, "webdesign.bewerken");
  const lines = parseSitemap(text);
  if (!lines.length) throw new UserFacingError("Vul minimaal één pagina in.");
  const existing = await db.websitePage.count({ where: { websiteId } });
  if (existing + lines.length > MAX_PAGES) throw new UserFacingError(`Maximaal ${MAX_PAGES} pagina's per sitemap.`);
  const base = (await db.websitePage.aggregate({ where: { websiteId, parentId: null }, _max: { sortOrder: true } }))._max.sortOrder ?? 0;
  await db.$transaction(async (tx) => {
    const stack: string[] = [];
    let n = 0;
    for (const l of lines) {
      stack.length = l.depth;
      const parentId = l.depth ? stack[l.depth - 1] ?? null : null;
      const p = await tx.websitePage.create({ data: { websiteId, parentId, title: l.title, path: l.depth === 0 && /^home(page)?$/i.test(l.title) ? "/" : null, sortOrder: base + (++n) * 10 } });
      stack[l.depth] = p.id;
    }
    await log(tx, websiteId, actor, `${lines.length} pagina${lines.length === 1 ? "" : "'s"} toegevoegd aan de sitemap`);
  });
  return lines.length;
}

// ───────────────────────── Onderhoud ─────────────────────────

export async function maintenanceChecklist() {
  const t = await db.maintenanceTemplate.findFirst({ where: { isDefault: true } }) ?? await db.maintenanceTemplate.findFirst({ orderBy: { createdAt: "asc" } });
  return t ? { id: t.id, name: t.name, items: t.items } : { id: null, name: "Standaard onderhoud", items: DEFAULT_MAINTENANCE_ITEMS };
}

export const checklistSchema = z.object({ items: z.array(z.string().trim().min(1).max(200)).min(1, "Minimaal één controlepunt").max(40) });
export async function saveChecklist(actor: CurrentUser, items: string[]) {
  const cur = await maintenanceChecklist();
  if (cur.id) await db.maintenanceTemplate.update({ where: { id: cur.id }, data: { items } });
  else await db.maintenanceTemplate.create({ data: { name: cur.name, items, isDefault: true } });
  await writeAudit({ action: "maintenance_template.update", entityType: "maintenance_template", entityId: cur.id ?? "standaard", actor, summary: `Onderhoudschecklist bijgewerkt (${items.length} punten)` });
}

export const runSchema = z.object({
  performedAt: dateStr,
  items: z.array(z.object({ label: z.string().trim().min(1).max(200), done: z.boolean(), note: z.string().trim().max(500).default("") })).min(1).max(40),
  notes: optText(4000),
});

export async function recordMaintenance(actor: CurrentUser, websiteId: string, v: z.infer<typeof runSchema>) {
  const w = await findWebsiteFor(actor, websiteId, "webdesign.bewerken");
  const when = day(v.performedAt);
  if (when > todayAmsterdam()) throw new UserFacingError("Een onderhoudsbeurt kan niet in de toekomst liggen.");
  const done = v.items.filter((i) => i.done).length;
  const next = nextMaintenance(w.maintenance as MaintenanceKey, when);
  await db.$transaction(async (tx) => {
    await tx.maintenanceRun.create({ data: { websiteId, performedAt: when, performedById: actor.id, performedByName: actor.name, items: v.items as Prisma.InputJsonValue, notes: v.notes } });
    // Volgende beurt rekent vanaf deze beurt (alleen vooruit; een oude beurt achteraf invoeren verschuift niets terug)
    if (next && (!w.nextMaintenanceAt || next > w.nextMaintenanceAt || w.nextMaintenanceAt <= when)) await tx.clientWebsite.update({ where: { id: websiteId }, data: { nextMaintenanceAt: next } });
    await log(tx, websiteId, actor, `Onderhoud uitgevoerd op ${formatDateLong(when)} (${done} van ${v.items.length} punten afgevinkt)`);
  });
  return { next: next ? isoDay(next) : null };
}

/**
 * Dagelijks: voor websites met onderhoud die binnen 7 dagen aan de beurt zijn een taak aanmaken voor wie het onderhoud doet
 * (of de verantwoordelijke). Eén taak per vervaldatum, nooit dubbel.
 */
export async function dailyWebsites(today = todayAmsterdam()) {
  const horizon = new Date(today.getTime() + 7 * 86_400_000);
  const due = await db.clientWebsite.findMany({
    where: { ...LIVE_WHERE, maintenance: { not: "NONE" }, status: { not: "OFFLINE" }, nextMaintenanceAt: { lte: horizon } },
    include: { client: { select: { name: true } } },
  });
  let tasks = 0;
  for (const w of due) {
    const when = w.nextMaintenanceAt!;
    if (w.maintenanceTaskFor && w.maintenanceTaskFor.getTime() === when.getTime()) continue;
    const assigneeId = w.maintenanceAssigneeId ?? w.leadId;
    try {
      const created = await db.$transaction(async (tx) => {
        // Claim deze vervaldatum; lukt alleen als nog niemand hem heeft geclaimd
        const claim = await tx.clientWebsite.updateMany({ where: { id: w.id, OR: [{ maintenanceTaskFor: null }, { maintenanceTaskFor: { not: when } }] }, data: { maintenanceTaskFor: when } });
        if (!claim.count) return null;
        const t = await tx.task.create({
          data: { title: `Onderhoud ${domainOf(w.url)}`, description: `Periodiek onderhoud (${MAINTENANCE[w.maintenance as MaintenanceKey].toLowerCase()}). Vink de checklist af in de werkplek Webdesign: ${link(w.id)}`, kind: "CLIENT", clientId: w.clientId, assigneeId, dueDate: when },
        });
        await tx.taskEvent.create({ data: { taskId: t.id, type: "created", summary: `Automatisch aangemaakt: onderhoud ${domainOf(w.url)}`, actorLabel: "Systeem" } });
        await log(tx, w.id, null, `Onderhoudstaak aangemaakt voor ${formatDateLong(when)}`);
        return t;
      });
      if (created) {
        tasks++;
        if (assigneeId) await emailNotifications(await notify([{ userId: assigneeId, type: "task.assigned", title: `Nieuwe taak: ${created.title}`, body: w.client.name, href: `/taken/${created.id}` }]));
      }
    } catch (e) { console.error("Onderhoudstaak mislukt", w.id, e); }
  }
  return { tasks };
}

// ───────────────────────── Portfolio-afbeelding ─────────────────────────

export const imageSchema = z.object({
  name: z.string().min(1).max(255),
  size: z.number().int().positive().max(8 * 1024 ** 2, "Maximaal 8 MB"),
  type: z.enum(["image/png", "image/jpeg", "image/webp"], { message: "Alleen PNG, JPG of WebP" }),
});
const safeName = (n: string) => n.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "afbeelding";

export async function startPortfolioImage(actor: CurrentUser, id: string, f: z.infer<typeof imageSchema>) {
  await findWebsiteFor(actor, id, "webdesign.bewerken");
  if (storageMode() === "none") throw new UserFacingError("De bestandsopslag is nog niet ingesteld (S3/R2). Afbeeldingen kunnen pas daarna.");
  const name = safeName(f.name);
  const file = await db.storedFile.create({ data: { storageKey: `w/${id}/${newToken(9)}/${name}`, name, size: BigInt(f.size), contentType: f.type, uploadedById: actor.id, uploadedByLabel: actor.name, websiteId: id } });
  return { fileId: file.id, url: (await presignUpload(file.storageKey, f.size)).url };
}
export async function finishPortfolioImage(actor: CurrentUser, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.websiteId || f.uploadedById !== actor.id) throw new ForbiddenError();
  await findWebsiteFor(actor, f.websiteId, "webdesign.bewerken");
  const size = await objectSize(f.storageKey);
  if (size === null || size !== Number(f.size)) throw new UserFacingError(`${f.name} is niet (volledig) geüpload. Probeer het opnieuw.`);
  const w = await db.clientWebsite.findUniqueOrThrow({ where: { id: f.websiteId } });
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: fileId }, data: { uploadedAt: new Date() } });
    if (w.portfolioImageId) await tx.storedFile.updateMany({ where: { id: w.portfolioImageId }, data: { deletedAt: new Date() } });
    await tx.clientWebsite.update({ where: { id: w.id }, data: { portfolioImageId: fileId } });
    await log(tx, w.id, actor, "Portfolioafbeelding bijgewerkt");
  });
}
async function imageUrl(fileId: string | null) {
  if (!fileId || storageMode() === "none") return null;
  const f = await db.storedFile.findFirst({ where: { id: fileId, uploadedAt: { not: null }, deletedAt: null } });
  return f ? presignDownload(f.storageKey, f.name, f.contentType, 600) : null;
}

// ───────────────────────── Overzichten ─────────────────────────

const ROW_INCLUDE = {
  client: { select: { id: true, name: true } }, lead: { select: { id: true, name: true } }, maintenanceAssignee: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } }, pages: { select: { status: true } },
} satisfies Prisma.ClientWebsiteInclude;
type RowSource = Prisma.ClientWebsiteGetPayload<{ include: typeof ROW_INCLUDE }>;

function toRow(w: RowSource, today: Date) {
  return {
    id: w.id, url: w.url, domain: domainOf(w.url), label: w.label, status: w.status as WebsiteStatusKey, platform: w.platform, stagingUrl: w.stagingUrl,
    client: w.client, lead: w.lead, project: w.project, tags: w.tags,
    pages: w.pages.length, pagesDone: w.pages.filter((p) => p.status === "DONE").length, progress: sitemapProgress(w.pages as { status: PageStatusKey }[]),
    launchedAt: w.launchedAt ? isoDay(w.launchedAt) : null,
    maintenance: w.maintenance as MaintenanceKey, maintenanceAssignee: w.maintenanceAssignee,
    nextMaintenanceAt: w.nextMaintenanceAt ? isoDay(w.nextMaintenanceAt) : null,
    maintenanceState: w.maintenance === "NONE" ? ("none" as const) : maintenanceState(w.nextMaintenanceAt, today),
    inPortfolio: w.inPortfolio, updatedAt: w.updatedAt.toISOString(),
  };
}
export type WebsiteRow = ReturnType<typeof toRow>;

export async function listWebsites(u: CurrentUser, f: { q?: string; status?: string; platform?: string; clientId?: string; mine?: boolean; maintenance?: string } = {}) {
  const where = await websiteScopeWhere(u, "webdesign.bekijken");
  if (!where) return [];
  const and: Prisma.ClientWebsiteWhereInput[] = [LIVE_WHERE, where];
  if (f.status === "bouw") and.push({ status: { in: IN_PROGRESS } });
  else if (f.status && (WEBSITE_STATUS_KEYS as string[]).includes(f.status)) and.push({ status: f.status as WebsiteStatusKey });
  else if (f.status !== "alle") and.push({ status: { not: "OFFLINE" } });
  if (f.platform) and.push({ platform: f.platform });
  if (f.clientId) and.push({ clientId: f.clientId });
  if (f.mine) and.push({ OR: [{ leadId: u.id }, { maintenanceAssigneeId: u.id }, { pages: { some: { assigneeId: u.id } } }] });
  if (f.maintenance === "ja") and.push({ maintenance: { not: "NONE" } });
  if (f.q?.trim()) {
    const q = f.q.trim().slice(0, 120);
    and.push({ OR: [{ url: { contains: q, mode: "insensitive" } }, { label: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, { tags: { has: q.toLowerCase() } }] });
  }
  const rows = await db.clientWebsite.findMany({ where: { AND: and }, include: ROW_INCLUDE, orderBy: [{ updatedAt: "desc" }], take: 500 });
  const today = todayAmsterdam();
  const order = (s: WebsiteStatusKey) => WEBSITE_STATUS_KEYS.indexOf(s);
  return rows.map((w) => toRow(w, today)).sort((a, b) => order(a.status) - order(b.status) || a.domain.localeCompare(b.domain));
}

export async function webdesignDashboard(u: CurrentUser) {
  const rows = await listWebsites(u, { status: "alle" });
  const active = rows.filter((r) => r.status !== "OFFLINE");
  return {
    counts: {
      building: active.filter((r) => IN_PROGRESS.includes(r.status)).length,
      review: active.filter((r) => r.status === "REVIEW").length,
      live: active.filter((r) => r.status === "LIVE").length,
      maintenanceLate: active.filter((r) => r.maintenanceState === "late").length,
      maintenanceSoon: active.filter((r) => r.maintenanceState === "soon").length,
    },
    building: active.filter((r) => IN_PROGRESS.includes(r.status)),
    maintenance: active.filter((r) => r.maintenanceState === "late" || r.maintenanceState === "soon").sort((a, b) => (a.nextMaintenanceAt ?? "").localeCompare(b.nextMaintenanceAt ?? "")),
    launches: active.filter((r) => r.launchedAt).sort((a, b) => b.launchedAt!.localeCompare(a.launchedAt!)).slice(0, 5),
    mine: active.filter((r) => r.lead?.id === u.id || r.maintenanceAssignee?.id === u.id),
  };
}

export async function websiteDetail(u: CurrentUser, id: string) {
  const base = await findWebsiteFor(u, id, "webdesign.bekijken", "page");
  const w = await db.clientWebsite.findUniqueOrThrow({
    where: { id: base.id },
    include: {
      ...ROW_INCLUDE,
      briefing: true,
      pages: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { assignee: { select: { id: true, name: true } } } },
      maintenanceRuns: { orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }], take: 50 },
      events: { orderBy: { createdAt: "desc" }, take: 100 },
    },
  });
  const today = todayAmsterdam();
  const row = toRow({ ...w, pages: w.pages }, today);
  const canEdit = !!(await findWebsiteFor(u, id, "webdesign.bewerken").catch(() => null));
  return {
    ...row,
    notes: w.notes, portfolioText: w.portfolioText, portfolioImage: await imageUrl(w.portfolioImageId),
    clientId: w.clientId, projectId: w.projectId, leadId: w.leadId, maintenanceAssigneeId: w.maintenanceAssigneeId,
    briefing: w.briefing ? {
      ...Object.fromEntries(BRIEFING_FIELDS.map((f) => [f.key, w.briefing![f.key] ?? ""])) as Record<(typeof BRIEFING_FIELDS)[number]["key"], string>,
      finalizedAt: w.briefing.finalizedAt?.toISOString() ?? null, updatedAt: w.briefing.updatedAt.toISOString(),
    } : null,
    pageList: w.pages.map((p) => ({ id: p.id, parentId: p.parentId, title: p.title, path: p.path, status: p.status as PageStatusKey, assignee: p.assignee, note: p.note })),
    runs: w.maintenanceRuns.map((r) => {
      const items = (Array.isArray(r.items) ? r.items : []) as { label: string; done: boolean; note?: string }[];
      return { id: r.id, performedAt: isoDay(r.performedAt), by: r.performedByName, items, done: items.filter((i) => i.done).length, notes: r.notes };
    }),
    events: w.events.map((e) => ({ id: e.id, summary: e.summary, by: e.actorLabel, at: e.createdAt.toISOString() })),
    can: { edit: canEdit, delete: !!(await findWebsiteFor(u, id, "webdesign.verwijderen").catch(() => null)), upload: storageMode() !== "none" },
  };
}
export type WebsiteDetail = Awaited<ReturnType<typeof websiteDetail>>;

export async function portfolio(u: CurrentUser) {
  const where = await websiteScopeWhere(u, "webdesign.bekijken");
  if (!where) return [];
  const rows = await db.clientWebsite.findMany({ where: { AND: [LIVE_WHERE, where, { inPortfolio: true }] }, include: { client: { select: { id: true, name: true } } }, orderBy: [{ launchedAt: { sort: "desc", nulls: "last" } }] });
  return Promise.all(rows.map(async (w) => ({
    id: w.id, url: w.url, domain: domainOf(w.url), label: w.label, client: w.client, platform: w.platform, tags: w.tags, text: w.portfolioText,
    status: w.status as WebsiteStatusKey, launchedAt: w.launchedAt ? isoDay(w.launchedAt) : null, image: await imageUrl(w.portfolioImageId),
  })));
}

export async function websiteFormOptions(u: CurrentUser) {
  const cw = await clientScopeWhere(u, "klanten.bekijken");
  const [clients, projects, staff, platforms] = await Promise.all([
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.project.findMany({ where: { deletedAt: null, clientId: { not: null }, status: { notIn: ["CANCELLED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true, clientId: true } }),
    db.user.findMany({ where: STAFF, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.clientWebsite.findMany({ where: { platform: { not: null }, deletedAt: null }, distinct: ["platform"], select: { platform: true } }),
  ]);
  return { clients, projects, staff, usedPlatforms: platforms.map((p) => p.platform!) };
}

/** Websites van één klant (klantkaart). */
export async function clientWebsitesForCard(u: CurrentUser, clientId: string) {
  return listWebsites(u, { clientId, status: "alle" });
}

export { PAGE_STATUS };
