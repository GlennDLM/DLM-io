import "server-only";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { SCOPE_RANK, type Permission, type Scope } from "@/lib/permissions";
import {
  CLIENT_HEALTH, CLIENT_STATUS, CLIENT_STATUS_KEYS, CLIENT_HEALTH_KEYS, formatClientNumber, normalizeTags, normalizeUrl,
  parseClientNumber, type ClientHealthKey, type ClientStatusKey,
} from "@/lib/clients";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { emailSchema } from "@/server/auth/policy";

// ───────────────────────── Rechten per bereik ─────────────────────────

/** Ruimste bereik dat de gebruiker voor dit recht heeft (null = geen recht). */
export function scopeFor(u: CurrentUser, p: Permission): Scope | null {
  if (u.isSuperAdmin) return "alles";
  return u.perms.map.get(p) ?? null;
}

/**
 * Welke klanten vallen binnen het bereik van een recht?
 *  alles      → alle klanten
 *  vakgebied  → toegewezen + klanten waar een collega met een gedeeld vakgebied accountmanager/betrokken is
 *  team       → toegewezen + klanten van collega's uit dezelfde afdeling
 *  toegewezen → accountmanager of betrokken medewerker
 *  eigen      → accountmanager of zelf aangemaakt
 * Geeft null terug als de gebruiker het recht helemaal niet heeft.
 */
export async function clientScopeWhere(u: CurrentUser, p: Permission): Promise<Prisma.ClientWhereInput | null> {
  const scope = scopeFor(u, p);
  if (!scope) return null;
  if (scope === "alles") return {};
  const assigned: Prisma.ClientWhereInput[] = [{ accountManagerId: u.id }, { members: { some: { userId: u.id } } }];
  if (scope === "eigen") return { OR: [{ accountManagerId: u.id }, { createdById: u.id }] };
  if (scope === "toegewezen") return { OR: assigned };
  const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true, disciplines: { select: { disciplineId: true } } } });
  if (scope === "team" && me?.departmentId) {
    const colleague: Prisma.UserWhereInput = { departmentId: me.departmentId };
    return { OR: [...assigned, { accountManager: colleague }, { members: { some: { user: colleague } } }] };
  }
  const ids = me?.disciplines.map((d) => d.disciplineId) ?? [];
  if (scope === "vakgebied" && ids.length) {
    const colleague: Prisma.UserWhereInput = { disciplines: { some: { disciplineId: { in: ids } } } };
    return { OR: [...assigned, { accountManager: colleague }, { members: { some: { user: colleague } } }] };
  }
  return { OR: assigned };
}

/** Klant ophalen binnen het bereik van een recht. Pagina's → 404, acties → ForbiddenError. */
export async function findClientFor(u: CurrentUser, id: string, p: Permission, mode: "page" | "action" = "action") {
  const where = await clientScopeWhere(u, p);
  const c = where ? await db.client.findFirst({ where: { AND: [{ id, deletedAt: null }, where] } }) : null;
  if (!c) {
    if (mode === "page") notFound();
    throw new ForbiddenError();
  }
  return c;
}

export const hasWideScope = (u: CurrentUser, p: Permission, min: Scope = "alles") => {
  const s = scopeFor(u, p);
  return !!s && SCOPE_RANK[s] >= SCOPE_RANK[min];
};

// ───────────────────────── Klantlogboek ─────────────────────────

type Tx = Prisma.TransactionClient;
export async function logClientEvent(tx: Tx, clientId: string, actor: { id: string; name: string } | null, type: string, summary: string) {
  await tx.clientEvent.create({ data: { clientId, type, summary, actorId: actor?.id ?? null, actorLabel: actor?.name ?? "Systeem" } });
}

// ───────────────────────── Validatie ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).transform((v) => v || null);
const optEmail = z.string().trim().toLowerCase().transform((v) => v || null).refine((v) => v === null || emailSchema.safeParse(v).success, "Ongeldig e-mailadres");
const optPhone = optText(30).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer");
const optDate = z.string().trim().transform((v) => (v ? new Date(v + "T00:00:00Z") : null)).refine((d) => d === null || !isNaN(d.getTime()), "Ongeldige datum");
const optUrl = z.string().trim().transform((v, ctx) => {
  if (!v) return null;
  const u = normalizeUrl(v);
  if (!u) { ctx.addIssue({ code: "custom", message: "Ongeldige website (bijv. voorbeeld.nl)" }); return z.NEVER; }
  return u;
});

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Vul een bedrijfsnaam in").max(160),
  legalName: optText(160),
  industry: optText(80),
  kvkNumber: z.string().trim().transform((v) => v.replace(/\s/g, "") || null).refine((v) => v === null || /^\d{8}$/.test(v), "Een KvK-nummer heeft 8 cijfers"),
  vatNumber: z.string().trim().toUpperCase().transform((v) => v.replace(/[\s.]/g, "") || null).refine((v) => v === null || /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(v), "Ongeldig btw-nummer (bijv. NL123456789B01)"),
  website: optUrl,
  phone: optPhone,
  email: optEmail,
  addressLine: optText(160),
  postalCode: z.string().trim().toUpperCase().transform((v) => v.replace(/^(\d{4})\s*([A-Z]{2})$/, "$1 $2") || null).pipe(z.string().max(12).nullable()),
  city: optText(80),
  country: z.string().trim().max(60).transform((v) => v || "Nederland"),
  status: z.enum(CLIENT_STATUS_KEYS as [ClientStatusKey, ...ClientStatusKey[]], { message: "Kies een status" }),
  accountManagerId: z.string().trim().transform((v) => v || null),
  startDate: optDate,
  source: optText(80),
  tags: z.string().default("").transform((v) => normalizeTags(v)),
  internalNotes: optText(5000),
});
export type ClientInput = z.infer<typeof clientSchema>;

export function parseClientForm(fd: FormData) {
  return clientSchema.safeParse(Object.fromEntries(fd));
}

const AUDIT_FIELDS = ["name", "legalName", "industry", "kvkNumber", "vatNumber", "website", "phone", "email", "addressLine", "postalCode", "city", "country", "status", "accountManagerId", "source", "internalNotes"] as const;

const clientData = (v: ClientInput) => ({
  name: v.name, legalName: v.legalName, industry: v.industry, kvkNumber: v.kvkNumber, vatNumber: v.vatNumber, website: v.website,
  phone: v.phone, email: v.email, addressLine: v.addressLine, postalCode: v.postalCode, city: v.city, country: v.country,
  status: v.status, startDate: v.startDate, source: v.source, tags: v.tags, internalNotes: v.internalNotes,
});

async function assertActiveUsers(ids: (string | null)[]) {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return;
  const n = await db.user.count({ where: { id: { in: list }, status: { not: "DEACTIVATED" } } });
  if (n !== list.length) throw new UserFacingError("Een gekozen medewerker bestaat niet (meer).");
}

/** Mogelijke dubbele klant (zelfde KvK-nummer of bedrijfsnaam). */
export async function findDuplicate(v: { name: string; kvkNumber: string | null }, exceptId?: string) {
  return db.client.findFirst({
    where: {
      deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}),
      OR: [{ name: { equals: v.name, mode: "insensitive" } }, ...(v.kvkNumber ? [{ kvkNumber: v.kvkNumber }] : [])],
    },
    select: { id: true, name: true, number: true },
  });
}

export class FieldError extends Error { constructor(public field: string, message: string) { super(message); } }

// ───────────────────────── Aanmaken / wijzigen ─────────────────────────

export async function createClient(actor: CurrentUser, v: ClientInput, opts: { allowDuplicate?: boolean } = {}) {
  const canAssign = !!scopeFor(actor, "klanten.toewijzen");
  const accountManagerId = canAssign ? v.accountManagerId : actor.id;
  await assertActiveUsers([accountManagerId]);
  if (!opts.allowDuplicate) {
    const dup = await findDuplicate(v);
    if (dup) throw new FieldError(v.kvkNumber && dup.name.toLowerCase() !== v.name.toLowerCase() ? "kvkNumber" : "name", `Bestaat al: ${dup.name} (${formatClientNumber(dup.number)})`);
  }
  // Wie alleen eigen/toegewezen klanten mag zien, blijft betrokken bij wat hij aanmaakt.
  const members = new Set<string>();
  if (!hasWideScope(actor, "klanten.bekijken") && accountManagerId !== actor.id) members.add(actor.id);

  return db.$transaction(async (tx) => {
    const c = await tx.client.create({
      data: {
        ...clientData(v), accountManagerId, createdById: actor.id,
        members: { create: [...members].map((userId) => ({ userId })) },
      },
    });
    await logClientEvent(tx, c.id, actor, "created", "Klant aangemaakt");
    await writeAudit({ action: "client.create", entityType: "client", entityId: c.id, actor, summary: `Klant ${c.name} (${formatClientNumber(c.number)}) aangemaakt` }, tx);
    return c;
  });
}

export async function updateClient(actor: CurrentUser, id: string, v: ClientInput) {
  const before = await findClientFor(actor, id, "klanten.bewerken");
  const canAssign = !!scopeFor(actor, "klanten.toewijzen");
  const assignChanged = before.accountManagerId !== v.accountManagerId;
  if (assignChanged && !canAssign) throw new UserFacingError("Je hebt geen rechten om de accountmanager te wijzigen.");
  if (assignChanged) await assertActiveUsers([v.accountManagerId]);
  const dup = await findDuplicate(v, id);
  if (dup) throw new FieldError(v.kvkNumber && dup.name.toLowerCase() !== v.name.toLowerCase() ? "kvkNumber" : "name", `Bestaat al: ${dup.name} (${formatClientNumber(dup.number)})`);

  const data = { ...clientData(v), ...(canAssign ? { accountManagerId: v.accountManagerId } : {}) };
  await db.$transaction(async (tx) => {
    await tx.client.update({ where: { id }, data });
    const changes = diff(before as unknown as Record<string, unknown>, { ...before, ...data } as unknown as Record<string, unknown>, [...AUDIT_FIELDS]);
    const tagsChanged = before.tags.join("|") !== v.tags.join("|");
    if (tagsChanged) changes.tags = { van: before.tags.join(", "), naar: v.tags.join(", ") };
    const startChanged = (before.startDate?.getTime() ?? null) !== (v.startDate?.getTime() ?? null);
    if (startChanged) changes.startDate = { van: before.startDate?.toISOString().slice(0, 10) ?? null, naar: v.startDate?.toISOString().slice(0, 10) ?? null };

    if (before.status !== v.status) {
      await logClientEvent(tx, id, actor, "status", `Status gewijzigd: ${CLIENT_STATUS[before.status].label} → ${CLIENT_STATUS[v.status].label}`);
    }
    if (before.accountManagerId !== (data.accountManagerId ?? before.accountManagerId)) {
      const am = v.accountManagerId ? await tx.user.findUnique({ where: { id: v.accountManagerId }, select: { name: true } }) : null;
      await logClientEvent(tx, id, actor, "account_manager", am ? `Accountmanager: ${am.name}` : "Accountmanager verwijderd");
    }
    const other = Object.keys(changes).filter((k) => k !== "status" && k !== "accountManagerId");
    if (other.length) await logClientEvent(tx, id, actor, "updated", "Klantgegevens bijgewerkt");
    if (Object.keys(changes).length || assignChanged) {
      await writeAudit({ action: "client.update", entityType: "client", entityId: id, actor, summary: `Klant ${v.name} bijgewerkt`, changes }, tx);
    }
  });
}

// ───────────────────────── Team bij de klant ─────────────────────────

/**
 * Medewerker aan het klantteam toevoegen of bijwerken: vakgebieden (in de dienstkleur)
 * en een vrije rol. De accountmanager mag hier ook in staan, met de eigen vakgebieden.
 */
export async function saveClientMember(actor: CurrentUser, clientId: string, v: { userId: string; disciplineIds: string[]; role: string | null }) {
  await findClientFor(actor, clientId, "klanten.toewijzen");
  const user = await db.user.findFirst({ where: { id: v.userId, status: { not: "DEACTIVATED" } }, select: { id: true, name: true } });
  if (!user) throw new UserFacingError("Deze medewerker bestaat niet (meer).");
  const ids = [...new Set(v.disciplineIds)];
  const disciplines = ids.length ? await db.discipline.findMany({ where: { id: { in: ids } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }) : [];
  if (disciplines.length !== ids.length) throw new UserFacingError("Een gekozen vakgebied bestaat niet (meer).");
  if (!disciplines.length && !v.role) throw new FieldError("role", "Kies minstens één vakgebied of vul een rol in");
  const existing = await db.clientMember.findUnique({ where: { clientId_userId: { clientId, userId: user.id } } });
  const what = [...disciplines.map((d) => d.name), ...(v.role ? [v.role] : [])].join(", ");
  await db.$transaction(async (tx) => {
    await tx.clientMember.upsert({
      where: { clientId_userId: { clientId, userId: user.id } },
      create: { clientId, userId: user.id, role: v.role },
      update: { role: v.role },
    });
    await tx.clientMemberDiscipline.deleteMany({ where: { clientId, userId: user.id } });
    if (ids.length) await tx.clientMemberDiscipline.createMany({ data: ids.map((disciplineId) => ({ clientId, userId: user.id, disciplineId })) });
    await logClientEvent(tx, clientId, actor, existing ? "member.updated" : "member.added", `${user.name} ${existing ? "doet nu" : "toegevoegd aan het team:"} ${what}`);
    await writeAudit({ action: "client.member", entityType: "client", entityId: clientId, actor, summary: `Klantteam: ${user.name} – ${what}`, changes: existing ? { rol: { van: existing.role, naar: v.role } } : undefined }, tx);
  });
  return user;
}

export async function removeClientMember(actor: CurrentUser, clientId: string, userId: string) {
  await findClientFor(actor, clientId, "klanten.toewijzen");
  const m = await db.clientMember.findUnique({ where: { clientId_userId: { clientId, userId } }, include: { user: { select: { name: true } } } });
  if (!m) throw new UserFacingError("Deze medewerker staat niet (meer) in het team.");
  await db.$transaction(async (tx) => {
    await tx.clientMember.delete({ where: { clientId_userId: { clientId, userId } } });
    await logClientEvent(tx, clientId, actor, "member.removed", `${m.user.name} uit het team gehaald`);
    await writeAudit({ action: "client.member", entityType: "client", entityId: clientId, actor, summary: `Klantteam: ${m.user.name} verwijderd` }, tx);
  });
  return m.user;
}

export async function setClientHealth(actor: CurrentUser, id: string, health: ClientHealthKey | null, reason: string) {
  const c = await findClientFor(actor, id, "klanten.bewerken");
  if (health && !CLIENT_HEALTH_KEYS.includes(health)) throw new UserFacingError("Kies een geldige score.");
  const r = reason.trim();
  if (health && r.length < 3) throw new FieldError("reason", "Geef de reden voor deze score (verplicht)");
  if (r.length > 500) throw new FieldError("reason", "Maximaal 500 tekens");
  await db.$transaction(async (tx) => {
    await tx.client.update({ where: { id }, data: { health, healthReason: health ? r : null, healthUpdatedAt: new Date(), healthUpdatedById: actor.id } });
    const label = health ? CLIENT_HEALTH[health].label : "geen score";
    await logClientEvent(tx, id, actor, "health", health ? `Klantgezondheid: ${label} – ${r}` : "Klantgezondheid gewist");
    await writeAudit({ action: "client.health", entityType: "client", entityId: id, actor, summary: `Klantgezondheid ${c.name}: ${label}`, changes: { health: { van: c.health, naar: health } } }, tx);
  });
}

export async function softDeleteClient(actor: CurrentUser, id: string) {
  const c = await findClientFor(actor, id, "klanten.verwijderen");
  await db.$transaction(async (tx) => {
    await tx.client.update({ where: { id }, data: { deletedAt: new Date() } });
    await logClientEvent(tx, id, actor, "deleted", "Klant naar de prullenbak verplaatst");
    await writeAudit({ action: "client.delete", entityType: "client", entityId: id, actor, summary: `Klant ${c.name} naar de prullenbak verplaatst` }, tx);
  });
  return c;
}

// ───────────────────────── Overzicht & filters ─────────────────────────

/** Contactpersoon zoeken: ieder woord moet voorkomen in voornaam, achternaam, e-mail of functie ("jan de vries"). */
export function contactSearchWhere(q: string, extra: (c: { contains: string; mode: "insensitive" }) => Prisma.ClientContactWhereInput[] = () => []): Prisma.ClientContactWhereInput {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  return {
    AND: words.map((w) => {
      const c = { contains: w, mode: "insensitive" as const };
      return { OR: [{ firstName: c }, { lastName: c }, { email: c }, { jobTitle: c }, ...extra(c)] };
    }),
  };
}

export type ClientFilters = { q?: string; status?: string; health?: string; am?: string; tag?: string };
export const PAGE_SIZE = 50;

export function filtersFromParams(sp: Record<string, string | string[] | undefined>): ClientFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 120) : undefined);
  return { q: one("q"), status: one("status"), health: one("gezondheid"), am: one("accountmanager"), tag: one("tag") };
}

/** Prisma-filter voor het klantenoverzicht (en de export). Bereik wordt altijd meegenomen. */
export function filterWhere(meId: string, f: ClientFilters): Prisma.ClientWhereInput[] {
  const and: Prisma.ClientWhereInput[] = [{ deletedAt: null }];
  if (f.status && (CLIENT_STATUS_KEYS as string[]).includes(f.status)) and.push({ status: f.status as ClientStatusKey });
  if (f.health === "geen") and.push({ health: null });
  else if (f.health && (CLIENT_HEALTH_KEYS as string[]).includes(f.health)) and.push({ health: f.health as ClientHealthKey });
  if (f.am === "mij") and.push({ accountManagerId: meId });
  else if (f.am === "geen") and.push({ accountManagerId: null });
  else if (f.am) and.push({ accountManagerId: f.am });
  if (f.tag) and.push({ tags: { has: f.tag } });
  const q = f.q?.trim();
  if (q) {
    const num = parseClientNumber(q);
    const contains = { contains: q, mode: "insensitive" as const };
    and.push({
      OR: [
        { name: contains }, { legalName: contains }, { city: contains }, { email: contains }, { website: contains }, { industry: contains },
        { kvkNumber: { startsWith: q.replace(/\s/g, "") } },
        ...(num !== null ? [{ number: num }] : []),
        { contacts: { some: { deletedAt: null, ...contactSearchWhere(q) } } },
      ],
    });
  }
  return and;
}

export async function clientTagOptions(scope: Prisma.ClientWhereInput) {
  const rows = await db.client.findMany({ where: { AND: [{ deletedAt: null }, scope] }, select: { tags: true } });
  const counts = new Map<string, number>();
  for (const r of rows) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nl")).slice(0, 30).map(([t]) => t);
}

/** Medewerkers die als accountmanager/betrokkene gekozen kunnen worden. */
export async function staffOptions() {
  const users = await db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return users.map((u) => ({ value: u.id, label: u.name }));
}
