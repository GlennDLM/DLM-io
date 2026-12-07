import "server-only";
import { notFound } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { formatDateLong } from "@/lib/format";
import { type Permission } from "@/lib/permissions";
import { ITEM_STATUS, blockingItems, fillEmail, mergeItems, onboardingProgress, type ItemKind, type ItemStatus } from "@/lib/onboarding";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { newToken } from "@/server/auth/crypto";
import { clientScopeWhere, scopeFor } from "@/server/clients";
import { projectScopeWhere } from "@/server/projects";
import { emailNotifications, notify } from "@/server/notifications";
import { objectSize, presignDownload, presignUpload, storageMode } from "@/server/storage";

const link = (id: string) => `/klanten/onboarding/${id}`;
const ITEM_KINDS = ["INFO", "UPLOAD", "ACCESS", "QUESTION"] as const;
export const MAX_INTAKE_FILE = 50 * 1024 ** 2;
const MAX_FILES_PER_ITEM = 25;

// ───────────────────────── Bereik ─────────────────────────

/** Wie mag een traject zien: alles, of eigen trajecten, trajecten van klanten en projecten binnen je bereik. */
export async function onboardingScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.OnboardingWhereInput | null> {
  const s = scopeFor(u, p);
  if (!s) return null;
  if (s === "alles") return {};
  const own: Prisma.OnboardingWhereInput[] = [{ ownerId: u.id }, { createdById: u.id }];
  if (s === "eigen") return { OR: own };
  const [cw, pw] = await Promise.all([clientScopeWhere(u, "klanten.bekijken"), projectScopeWhere(u, "projecten.bekijken")]);
  return { OR: [...own, ...(cw ? [{ client: { AND: [{ deletedAt: null }, cw] } }] : []), ...(pw ? [{ project: { AND: [{ deletedAt: null }, pw] } }] : [])] };
}

export async function findOnboardingFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await onboardingScopeWhere(u, p);
  const o = where ? await db.onboarding.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!o) { if (mode === "page") notFound(); throw new ForbiddenError(); }
  return o;
}

async function logOnboarding(tx: Prisma.TransactionClient, onboardingId: string, actor: { id: string; name: string } | null, summary: string, label?: string) {
  await tx.onboardingEvent.create({ data: { onboardingId, summary, actorId: actor?.id ?? null, actorLabel: label ?? actor?.name ?? "Systeem" } });
}

/** Status van het traject bijwerken: afgerond zodra alle verplichte onderdelen gecontroleerd (of niet nodig) zijn. */
async function syncStatus(tx: Prisma.TransactionClient, id: string, actor: { id: string; name: string } | null) {
  const o = await tx.onboarding.findUniqueOrThrow({ where: { id }, include: { items: { select: { status: true, required: true } } } });
  if (o.status === "CANCELLED") return;
  const p = onboardingProgress(o.items.map((i) => ({ status: i.status as ItemStatus, required: i.required })));
  const done = p.done === p.total && p.toReview === 0;
  if (done && o.status === "OPEN") {
    await tx.onboarding.update({ where: { id }, data: { status: "COMPLETED", completedAt: new Date() } });
    await logOnboarding(tx, id, actor, "Onboarding afgerond: alle verplichte onderdelen zijn gecontroleerd");
  } else if (!done && o.status === "COMPLETED") {
    await tx.onboarding.update({ where: { id }, data: { status: "OPEN", completedAt: null } });
    await logOnboarding(tx, id, actor, "Onboarding heropend");
  }
}

// ───────────────────────── Templates ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).nullable().optional().transform((v) => v || null);
export const templateItemSchema = z.object({
  title: z.string().trim().min(2, "Vul bij ieder onderdeel een titel in").max(160),
  category: z.string().trim().max(60).default("Algemeen").transform((v) => v || "Algemeen"),
  kind: z.enum(ITEM_KINDS),
  instructions: optText(3000),
  link: optText(500).refine((v) => !v || /^https:\/\//i.test(v), "Een link begint met https://"),
  required: z.boolean(),
  blocksProject: z.boolean(),
});
export const templateSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in").max(80),
  description: optText(300),
  isActive: z.boolean(),
  items: z.array(templateItemSchema).max(60),
});

export async function listTemplates(opts: { activeOnly?: boolean } = {}) {
  return db.onboardingTemplate.findMany({
    where: opts.activeOnly ? { isActive: true } : {}, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { items: { orderBy: { sortOrder: "asc" } }, services: { where: { deletedAt: null }, select: { id: true, name: true } } },
  });
}

export async function saveTemplate(actor: CurrentUser, id: string | null, v: z.infer<typeof templateSchema>) {
  const clash = await db.onboardingTemplate.findFirst({ where: { name: { equals: v.name, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new UserFacingError("Er bestaat al een template met deze naam.");
  const items = v.items.map((it, i) => ({ ...it, sortOrder: i }));
  const t = await db.$transaction(async (tx) => {
    if (id) {
      await tx.onboardingTemplateItem.deleteMany({ where: { templateId: id } });
      return tx.onboardingTemplate.update({ where: { id }, data: { name: v.name, description: v.description, isActive: v.isActive, items: { create: items } } });
    }
    return tx.onboardingTemplate.create({ data: { name: v.name, description: v.description, isActive: v.isActive, items: { create: items } } });
  });
  // Bestaande trajecten veranderen niet mee: zij hebben een eigen kopie van de onderdelen.
  await writeAudit({ action: id ? "onboarding_template.update" : "onboarding_template.create", entityType: "onboarding_template", entityId: t.id, actor, summary: `Onboardingtemplate ${t.name} ${id ? "gewijzigd" : "aangemaakt"}` });
  return t;
}

// ───────────────────────── Trajecten ─────────────────────────

export const createSchema = z.object({
  title: z.string().trim().min(2, "Vul een titel in").max(160),
  clientId: z.string().min(1, "Kies een klant"),
  templateIds: z.array(z.string()).max(20),
  contractId: z.string().optional().transform((v) => v || null),
  projectId: z.string().optional().transform((v) => v || null),
  ownerId: z.string().optional().transform((v) => v || null),
  dueDate: z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(`${v}T00:00:00Z`);
    if (isNaN(d.getTime())) { ctx.addIssue({ code: "custom", message: "Ongeldige datum" }); return z.NEVER; }
    return d;
  }),
  intro: optText(3000),
});
export type OnboardingInput = z.infer<typeof createSchema>;

async function templateItems(templateIds: string[]) {
  if (!templateIds.length) return [];
  const ts = await db.onboardingTemplate.findMany({ where: { id: { in: templateIds } }, include: { items: { orderBy: { sortOrder: "asc" } } } });
  const ordered = templateIds.map((id) => ts.find((t) => t.id === id)).filter(Boolean) as typeof ts;
  return mergeItems(ordered.map((t) => t.items.map((i) => ({
    title: i.title, category: i.category, kind: i.kind as ItemKind, instructions: i.instructions, link: i.link, required: i.required, blocksProject: i.blocksProject,
  }))));
}

export async function createOnboarding(actor: CurrentUser, v: OnboardingInput, extra: { quoteId?: string | null } = {}, tx0?: Prisma.TransactionClient) {
  const cw = await clientScopeWhere(actor, "klanten.bekijken");
  const client = cw ? await db.client.findFirst({ where: { AND: [{ id: v.clientId, deletedAt: null }, cw] } }) : null;
  if (!client) throw new UserFacingError("Deze klant bestaat niet of je hebt er geen toegang toe.");
  if (v.contractId && !(await db.contract.count({ where: { id: v.contractId, clientId: client.id, deletedAt: null } }))) throw new UserFacingError("Het gekozen contract hoort niet bij deze klant.");
  if (v.projectId && !(await db.project.count({ where: { id: v.projectId, clientId: client.id, deletedAt: null } }))) throw new UserFacingError("Het gekozen project hoort niet bij deze klant.");
  const items = await templateItems(v.templateIds);
  const settings = await db.companySettings.findUnique({ where: { id: "default" }, select: { onboardingIntro: true } });
  const run = async (tx: Prisma.TransactionClient) => {
    const o = await tx.onboarding.create({
      data: {
        title: v.title, clientId: client.id, contractId: v.contractId, projectId: v.projectId, quoteId: extra.quoteId ?? null, token: newToken(24),
        intro: v.intro ?? settings?.onboardingIntro ?? null, dueDate: v.dueDate, ownerId: v.ownerId ?? actor.id, createdById: actor.id,
        items: { create: items.map((i, n) => ({ ...i, link: i.link ?? null, required: i.required ?? true, blocksProject: !!i.blocksProject, status: "REQUESTED" as const, sortOrder: n })) },
      },
    });
    await logOnboarding(tx, o.id, actor, `Onboarding aangemaakt met ${items.length} onderdelen`);
    await tx.clientEvent.create({ data: { clientId: client.id, type: "onboarding", summary: `Onboarding gestart: ${o.title}`, actorId: actor.id, actorLabel: actor.name } });
    await writeAudit({ action: "onboarding.create", entityType: "onboarding", entityId: o.id, actor, summary: `Onboarding ${o.title} aangemaakt` }, tx);
    return o;
  };
  return tx0 ? run(tx0) : db.$transaction(run);
}

export const headerSchema = createSchema.omit({ templateIds: true, clientId: true });
export async function saveOnboardingHeader(actor: CurrentUser, id: string, v: z.infer<typeof headerSchema>) {
  const o = await findOnboardingFor(actor, id, "onboarding.bewerken");
  if (v.contractId && !(await db.contract.count({ where: { id: v.contractId, clientId: o.clientId, deletedAt: null } }))) throw new UserFacingError("Het gekozen contract hoort niet bij deze klant.");
  if (v.projectId && !(await db.project.count({ where: { id: v.projectId, clientId: o.clientId, deletedAt: null } }))) throw new UserFacingError("Het gekozen project hoort niet bij deze klant.");
  await db.$transaction(async (tx) => {
    await tx.onboarding.update({ where: { id }, data: { title: v.title, contractId: v.contractId, projectId: v.projectId, ownerId: v.ownerId, dueDate: v.dueDate, intro: v.intro } });
    await logOnboarding(tx, id, actor, "Gegevens bijgewerkt");
  });
}

/** Onderdelen van een template toevoegen aan een bestaand traject (dubbele titels worden overgeslagen). */
export async function addTemplateToOnboarding(actor: CurrentUser, id: string, templateId: string) {
  await findOnboardingFor(actor, id, "onboarding.bewerken");
  const existing = await db.onboardingItem.findMany({ where: { onboardingId: id }, select: { title: true, sortOrder: true } });
  const have = new Set(existing.map((e) => e.title.trim().toLowerCase()));
  const add = (await templateItems([templateId])).filter((i) => !have.has(i.title.trim().toLowerCase()));
  const start = Math.max(-1, ...existing.map((e) => e.sortOrder)) + 1;
  await db.$transaction(async (tx) => {
    if (add.length) await tx.onboardingItem.createMany({ data: add.map((i, n) => ({ ...i, onboardingId: id, link: i.link ?? null, required: i.required ?? true, blocksProject: !!i.blocksProject, sortOrder: start + n })) });
    await logOnboarding(tx, id, actor, `${add.length} onderdelen toegevoegd uit een template`);
    await syncStatus(tx, id, actor);
  });
  return add.length;
}

export const itemSchema = templateItemSchema;
export async function addItem(actor: CurrentUser, id: string, v: z.infer<typeof itemSchema>) {
  await findOnboardingFor(actor, id, "onboarding.bewerken");
  const last = await db.onboardingItem.aggregate({ where: { onboardingId: id }, _max: { sortOrder: true } });
  await db.$transaction(async (tx) => {
    await tx.onboardingItem.create({ data: { ...v, onboardingId: id, status: "REQUESTED", sortOrder: (last._max.sortOrder ?? -1) + 1 } });
    await logOnboarding(tx, id, actor, `Onderdeel toegevoegd: ${v.title}`);
    await syncStatus(tx, id, actor);
  });
}

async function itemFor(actor: CurrentUser, itemId: string) {
  const it = await db.onboardingItem.findUnique({ where: { id: itemId } });
  if (!it) throw new ForbiddenError();
  const o = await findOnboardingFor(actor, it.onboardingId, "onboarding.bewerken");
  return { it, o };
}

export async function updateItem(actor: CurrentUser, itemId: string, v: z.infer<typeof itemSchema>) {
  const { it } = await itemFor(actor, itemId);
  await db.$transaction(async (tx) => {
    await tx.onboardingItem.update({ where: { id: itemId }, data: v });
    await logOnboarding(tx, it.onboardingId, actor, `Onderdeel gewijzigd: ${v.title}`);
    await syncStatus(tx, it.onboardingId, actor);
  });
}

export async function removeItem(actor: CurrentUser, itemId: string) {
  const { it } = await itemFor(actor, itemId);
  if (await db.storedFile.count({ where: { onboardingItemId: itemId, deletedAt: null, uploadedAt: { not: null } } })) {
    throw new UserFacingError("Dit onderdeel heeft aangeleverde bestanden. Zet het op Niet nodig in plaats van het te verwijderen.");
  }
  await db.$transaction(async (tx) => {
    await tx.onboardingItem.delete({ where: { id: itemId } });
    await logOnboarding(tx, it.onboardingId, actor, `Onderdeel verwijderd: ${it.title}`);
    await syncStatus(tx, it.onboardingId, actor);
  });
}

export const reviewSchema = z.object({
  status: z.enum(["REQUESTED", "DELIVERED", "APPROVED", "REJECTED", "NOT_NEEDED"]),
  note: optText(1000),
}).superRefine((v, ctx) => { if (v.status === "REJECTED" && !v.note) ctx.addIssue({ code: "custom", path: ["note"], message: "Geef aan wat er nog nodig is" }); });

/** Status van een onderdeel wijzigen (controleren, afkeuren, opnieuw aanvragen, niet nodig). */
export async function reviewItem(actor: CurrentUser, itemId: string, v: z.infer<typeof reviewSchema>) {
  const { it, o } = await itemFor(actor, itemId);
  if (o.status === "CANCELLED") throw new UserFacingError("Deze onboarding is geannuleerd.");
  await db.$transaction(async (tx) => {
    await tx.onboardingItem.update({
      where: { id: itemId },
      data: {
        status: v.status, reviewNote: v.status === "REJECTED" ? v.note : v.status === "APPROVED" ? null : it.reviewNote,
        ...(["APPROVED", "REJECTED", "NOT_NEEDED"].includes(v.status) ? { reviewedById: actor.id, reviewedAt: new Date() } : {}),
        ...(v.status === "DELIVERED" && !it.deliveredAt ? { deliveredAt: new Date() } : {}),
      },
    });
    await logOnboarding(tx, o.id, actor, `${it.title}: ${ITEM_STATUS[v.status].label.toLowerCase()}${v.status === "REJECTED" && v.note ? ` (${v.note})` : ""}`);
    await syncStatus(tx, o.id, actor);
  });
}

export async function setOnboardingStatus(actor: CurrentUser, id: string, status: "CANCELLED" | "OPEN") {
  const o = await findOnboardingFor(actor, id, "onboarding.bewerken");
  await db.$transaction(async (tx) => {
    await tx.onboarding.update({ where: { id }, data: { status, completedAt: null } });
    await logOnboarding(tx, id, actor, status === "CANCELLED" ? "Onboarding geannuleerd (de klantlink werkt niet meer)" : "Onboarding heropend");
    if (status === "OPEN") await syncStatus(tx, id, actor);
  });
  return o;
}

/** Nieuwe klantlink: de oude link werkt direct niet meer. */
export async function regenerateToken(actor: CurrentUser, id: string) {
  await findOnboardingFor(actor, id, "onboarding.bewerken");
  await db.$transaction(async (tx) => {
    await tx.onboarding.update({ where: { id }, data: { token: newToken(24) } });
    await logOnboarding(tx, id, actor, "Nieuwe klantlink gemaakt; de vorige link werkt niet meer");
  });
}

export async function softDeleteOnboarding(actor: CurrentUser, id: string) {
  const o = await findOnboardingFor(actor, id, "onboarding.verwijderen");
  await db.onboarding.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit({ action: "onboarding.delete", entityType: "onboarding", entityId: id, actor, summary: `Onboarding ${o.title} naar de prullenbak` });
}

// ───────────────────────── Overzichten ─────────────────────────

export async function listOnboardings(u: CurrentUser, f: { status?: string; clientId?: string; q?: string } = {}) {
  const where = await onboardingScopeWhere(u, "onboarding.bekijken");
  if (!where) return [];
  const q = f.q?.trim();
  const rows = await db.onboarding.findMany({
    where: { AND: [where, { deletedAt: null }, f.clientId ? { clientId: f.clientId } : {},
      f.status === "afgerond" ? { status: "COMPLETED" } : f.status === "geannuleerd" ? { status: "CANCELLED" } : f.status === "alle" ? {} : { status: "OPEN" },
      q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }] } : {}] },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], take: 300,
    include: { client: { select: { id: true, name: true } }, owner: { select: { name: true } }, project: { select: { id: true, name: true } }, items: { select: { status: true, required: true, blocksProject: true } } },
  });
  return rows.map((o) => {
    const items = o.items.map((i) => ({ status: i.status as ItemStatus, required: i.required, blocksProject: i.blocksProject }));
    return {
      id: o.id, title: o.title, status: o.status, client: o.client, owner: o.owner, project: o.project, dueDate: o.dueDate, createdAt: o.createdAt,
      progress: onboardingProgress(items), blocking: blockingItems(items).length,
    };
  });
}
export type OnboardingRow = Awaited<ReturnType<typeof listOnboardings>>[number];

export async function onboardingDetail(u: CurrentUser, id: string) {
  const base = await findOnboardingFor(u, id, "onboarding.bekijken", "page");
  return db.onboarding.findUniqueOrThrow({
    where: { id: base.id },
    include: {
      client: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } }, contract: { select: { id: true, number: true, title: true } },
      project: { select: { id: true, name: true } }, quote: { select: { id: true, number: true } },
      items: { orderBy: { sortOrder: "asc" }, include: { files: { where: { deletedAt: null, uploadedAt: { not: null } }, orderBy: { uploadedAt: "asc" } } } },
      events: { orderBy: { occurredAt: "desc" }, take: 40 },
    },
  });
}

/** Openstaande blokkerende onderdelen voor een project (voor de melding op de projectpagina). */
export async function projectBlockers(projectId: string) {
  const os = await db.onboarding.findMany({
    where: { projectId, deletedAt: null, status: "OPEN" },
    select: { id: true, title: true, items: { where: { blocksProject: true }, select: { title: true, status: true, blocksProject: true } } },
  });
  return os.map((o) => ({ id: o.id, title: o.title, items: blockingItems(o.items.map((i) => ({ ...i, status: i.status as ItemStatus }))).map((i) => ({ title: i.title, status: i.status })) }))
    .filter((o) => o.items.length);
}

export async function onboardingFormOptions(u: CurrentUser) {
  const [cw, pw] = await Promise.all([clientScopeWhere(u, "klanten.bekijken"), projectScopeWhere(u, "projecten.bekijken")]);
  const [clients, staff, templates, contracts, projects] = await Promise.all([
    cw ? db.client.findMany({ where: { AND: [{ deletedAt: null }, cw] }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.onboardingTemplate.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, description: true, _count: { select: { items: true } } } }),
    db.contract.findMany({ where: { deletedAt: null, status: { not: "ENDED" } }, orderBy: { number: "desc" }, take: 300, select: { id: true, number: true, title: true, clientId: true } }),
    pw ? db.project.findMany({ where: { AND: [{ deletedAt: null }, pw] }, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, name: true, clientId: true } }) : [],
  ]);
  return {
    clients: clients.map((c) => ({ value: c.id, label: c.name })), staff: staff.map((s) => ({ value: s.id, label: s.name })),
    templates: templates.map((t) => ({ id: t.id, name: t.name, description: t.description, count: t._count.items })),
    contracts: contracts.map((c) => ({ value: c.id, label: `C-${String(c.number).padStart(4, "0")} ${c.title}`, clientId: c.clientId })),
    projects: projects.map((p) => ({ value: p.id, label: p.name, clientId: p.clientId })),
  };
}
export type OnboardingFormOptions = Awaited<ReturnType<typeof onboardingFormOptions>>;

// ───────────────────────── Overdracht vanuit een offerte ─────────────────────────

/**
 * Geaccepteerde offerte overdragen naar uitvoering: contract (concept, bij terugkerende diensten), onboarding en project.
 * Alles is idempotent: opnieuw uitvoeren maakt niets dubbel en vult alleen aan wat nog ontbreekt.
 */
export async function handoverFromQuote(actor: CurrentUser, quoteId: string) {
  const { findQuoteFor, projectFromQuote } = await import("@/server/quotes");
  const { contractFromQuote } = await import("@/server/contracts");
  const q = await findQuoteFor(actor, quoteId, "offertes.bekijken");
  if (q.status !== "ACCEPTED") throw new UserFacingError("Draag een offerte pas over als hij is geaccepteerd.");
  if (!q.clientId) throw new UserFacingError("Zet de lead eerst om naar een klant.");
  const done: string[] = [];

  const lines = await db.quoteLine.findMany({ where: { quoteId, selected: true }, include: { service: { select: { onboardingTemplateId: true } } } });
  let contractId: string | null = null;
  if (scopeFor(actor, "contracten.aanmaken") && lines.some((l) => l.interval !== "ONCE")) {
    const r = await contractFromQuote(actor, quoteId);
    contractId = r.contract.id;
    done.push(r.created ? "contract (concept) aangemaakt" : "contract bestond al");
  }
  let projectId: string | null = null;
  if (scopeFor(actor, "projecten.aanmaken")) {
    const p = await projectFromQuote(actor, quoteId);
    projectId = p.id;
    done.push(p.existed ? "project bestond al" : "project aangemaakt");
  }
  let onboardingId: string | null = null;
  if (scopeFor(actor, "onboarding.aanmaken")) {
    const existing = await db.onboarding.findFirst({ where: { quoteId } });
    if (existing) {
      onboardingId = existing.id;
      if ((!existing.projectId && projectId) || (!existing.contractId && contractId)) {
        await db.onboarding.update({ where: { id: existing.id }, data: { projectId: existing.projectId ?? projectId, contractId: existing.contractId ?? contractId } });
      }
      done.push(existing.deletedAt ? "onboarding staat in de prullenbak" : "onboarding bestond al");
    } else {
      const basis = await db.onboardingTemplate.findFirst({ where: { name: "Basis", isActive: true }, select: { id: true } });
      const ids = [...new Set([basis?.id, ...lines.map((l) => l.service?.onboardingTemplateId)].filter(Boolean) as string[])];
      try {
        const o = await createOnboarding(actor, { title: `Onboarding ${q.title}`.slice(0, 160), clientId: q.clientId, templateIds: ids, contractId, projectId, ownerId: q.ownerId ?? actor.id, dueDate: null, intro: null }, { quoteId });
        onboardingId = o.id;
        done.push("onboarding aangemaakt");
      } catch (e) {
        // Gelijktijdige overdracht: de unieke offertekoppeling voorkomt een tweede traject.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          onboardingId = (await db.onboarding.findFirst({ where: { quoteId } }))?.id ?? null;
          done.push("onboarding bestond al");
        } else throw e;
      }
    }
  }
  if (!done.length) throw new UserFacingError("Je hebt geen rechten om contracten, projecten of onboardings aan te maken.");
  await db.quoteEvent.create({ data: { quoteId, type: "handover", summary: `Overgedragen naar uitvoering: ${done.join(", ")}`, actorId: actor.id } });
  return { contractId, projectId, onboardingId, summary: done };
}

// ───────────────────────── Intakepagina voor de klant ─────────────────────────

const validToken = (t: string) => /^[A-Za-z0-9_-]{20,64}$/.test(t);

export async function publicOnboarding(token: string) {
  if (!validToken(token)) return null;
  const o = await db.onboarding.findUnique({
    where: { token },
    include: {
      client: { select: { name: true } }, owner: { select: { name: true, email: true } },
      items: { where: { status: { not: "NOT_NEEDED" } }, orderBy: { sortOrder: "asc" }, include: { files: { where: { deletedAt: null, uploadedAt: { not: null } }, select: { id: true, name: true, size: true } } } },
    },
  });
  if (!o || o.deletedAt || o.status === "CANCELLED") return null;
  const settings = await db.companySettings.findUnique({ where: { id: "default" }, select: { companyName: true, email: true } });
  const email = settings?.email ?? null;
  return {
    id: o.id, title: o.title, client: o.client.name, status: o.status, dueDate: o.dueDate, owner: o.owner?.name ?? null, company: settings?.companyName ?? "De Leo Media", email,
    intro: o.intro,
    items: o.items.map((i) => ({
      id: i.id, title: i.title, category: i.category, kind: i.kind as ItemKind, instructions: fillEmail(i.instructions, email), link: i.link, required: i.required,
      status: i.status as ItemStatus, answer: i.answer, reviewNote: i.reviewNote, files: i.files.map((f) => ({ id: f.id, name: f.name, size: Number(f.size) })),
    })),
  };
}

async function publicItem(token: string, itemId: string) {
  if (!validToken(token)) throw new UserFacingError("Deze link is ongeldig.");
  const it = await db.onboardingItem.findFirst({ where: { id: itemId, onboarding: { token, deletedAt: null } }, include: { onboarding: true } });
  if (!it || it.onboarding.status === "CANCELLED") throw new UserFacingError("Deze link is ongeldig of verlopen.");
  if (it.status === "APPROVED" || it.status === "NOT_NEEDED") throw new UserFacingError("Dit onderdeel is al afgerond.");
  return it;
}

/** Een veelvoorkomende vergissing tegenhouden: wachtwoorden horen niet in het formulier. */
export function looksLikePassword(text: string) {
  return /\b(wachtwoord|password|passwd|wachtw|ww)\s*[:=]\s*\S+/i.test(text);
}

async function notifyDelivered(tx: Prisma.TransactionClient, o: { id: string; title: string; ownerId: string | null; createdById: string | null }, itemTitle: string) {
  const userId = o.ownerId ?? o.createdById;
  if (!userId) return [];
  const day = new Date().toISOString().slice(0, 10);
  return notify([{ userId, type: "onboarding.delivered", title: `Aangeleverd voor ${o.title}`, body: itemTitle, href: link(o.id), dedupeKey: `onboarding:${o.id}:${day}` }], tx);
}

export const answerSchema = z.object({
  answer: z.string().trim().max(5000, "Maximaal 5000 tekens").refine((v) => !looksLikePassword(v), "Stuur geen wachtwoorden via dit formulier. Geef ons toegang via ons e-mailadres, of laat weten dat we contact moeten opnemen."),
});

/** De klant levert een onderdeel aan (tekst en/of eerder geüploade bestanden). */
export async function deliverItem(token: string, itemId: string, answer: string) {
  const it = await publicItem(token, itemId);
  const files = await db.storedFile.count({ where: { onboardingItemId: itemId, deletedAt: null, uploadedAt: { not: null } } });
  if (!answer && !files) throw new UserFacingError(it.kind === "UPLOAD" ? "Upload eerst een bestand." : "Vul eerst een antwoord in.");
  const created = await db.$transaction(async (tx) => {
    await tx.onboardingItem.update({ where: { id: itemId }, data: { status: "DELIVERED", answer: answer || it.answer, deliveredAt: new Date() } });
    await logOnboarding(tx, it.onboardingId, null, `${it.title}: aangeleverd door de klant`, "Klant");
    return notifyDelivered(tx, it.onboarding, it.title);
  });
  await emailNotifications(created);
}

export const intakeFileSchema = z.object({ name: z.string().min(1).max(255), size: z.number().int().positive().max(MAX_INTAKE_FILE, "Maximaal 50 MB per bestand"), type: z.string().max(120) });
const safeName = (n: string) => n.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "bestand";

export async function startIntakeUpload(token: string, itemId: string, f: z.infer<typeof intakeFileSchema>) {
  const it = await publicItem(token, itemId);
  if (storageMode() === "none") throw new UserFacingError("Uploaden is op dit moment niet mogelijk. Stuur de bestanden per e-mail.");
  if ((await db.storedFile.count({ where: { onboardingItemId: itemId, deletedAt: null } })) >= MAX_FILES_PER_ITEM) throw new UserFacingError(`Maximaal ${MAX_FILES_PER_ITEM} bestanden per onderdeel.`);
  const name = safeName(f.name);
  const file = await db.storedFile.create({
    data: { storageKey: `ob/${it.onboardingId}/${newToken(9)}/${name}`, name, size: BigInt(f.size), contentType: f.type || "application/octet-stream", uploadedByLabel: "Klant", onboardingItemId: itemId },
  });
  return { fileId: file.id, url: (await presignUpload(file.storageKey, f.size)).url };
}

export async function finishIntakeUpload(token: string, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.onboardingItemId || f.uploadedAt) throw new UserFacingError("Deze upload is ongeldig.");
  const it = await publicItem(token, f.onboardingItemId);
  const size = await objectSize(f.storageKey);
  if (size === null || size !== Number(f.size)) throw new UserFacingError(`${f.name} is niet (volledig) geüpload. Probeer het opnieuw.`);
  await db.$transaction(async (tx) => {
    await tx.storedFile.update({ where: { id: fileId }, data: { uploadedAt: new Date() } });
    await logOnboarding(tx, it.onboardingId, null, `${it.title}: bestand geüpload (${f.name})`, "Klant");
  });
}

export async function removeIntakeFile(token: string, fileId: string) {
  const f = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!f?.onboardingItemId) throw new UserFacingError("Bestand niet gevonden.");
  const it = await publicItem(token, f.onboardingItemId);
  if (it.status === "DELIVERED") throw new UserFacingError("Dit onderdeel wordt gecontroleerd. Neem contact op als je iets wilt wijzigen.");
  await db.storedFile.update({ where: { id: fileId }, data: { deletedAt: new Date() } });
}

/** Downloadlink voor een aangeleverd bestand (medewerker met leesrecht op het traject). */
export async function intakeFileUrl(u: CurrentUser, fileId: string) {
  const f = await db.storedFile.findFirst({ where: { id: fileId, deletedAt: null, uploadedAt: { not: null }, onboardingItemId: { not: null } }, include: { onboardingItem: { select: { onboardingId: true } } } });
  if (!f?.onboardingItem) return null;
  const where = await onboardingScopeWhere(u, "onboarding.bekijken");
  if (!where || !(await db.onboarding.count({ where: { AND: [{ id: f.onboardingItem.onboardingId, deletedAt: null }, where] } }))) return null;
  return presignDownload(f.storageKey, f.name, f.contentType);
}

export const dueLabel = (d: Date | null) => (d ? formatDateLong(d) : null);
