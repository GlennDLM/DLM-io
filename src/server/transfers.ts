import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { writeAudit } from "@/lib/audit";
import { emailSchema } from "@/server/auth/policy";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { hashPassword, newToken, sha256, verifyPassword } from "@/server/auth/crypto";
import { scopeFor } from "@/server/clients";
import { FieldError, resolveLinks } from "@/server/hours";
import { mailConfigured, sendMail } from "@/server/mail";
import { emailNotifications, notify } from "@/server/notifications";
import { deleteObjects, objectSize, presignDownload, presignUpload, storageMode } from "@/server/storage";

const GB = 1024 ** 3;
export const TRANSFER_LIMITS = {
  maxFileBytes: env.TRANSFER_MAX_FILE_GB * GB,
  maxTotalBytes: env.TRANSFER_MAX_TOTAL_GB * GB,
  storageCapBytes: env.TRANSFER_STORAGE_CAP_GB * GB,
  maxDays: env.TRANSFER_MAX_DAYS,
};
export const transferBase = () => (env.TRANSFER_URL ?? env.APP_URL).replace(/\/$/, "");
export const transferLink = (token: string) => `${transferBase()}/t/${token}`;

export async function transferScopeWhere(u: CurrentUser): Promise<Prisma.TransferWhereInput | null> {
  const s = scopeFor(u, "transfers.bekijken");
  if (!s) return null;
  return s === "alles" ? {} : { senderId: u.id };
}

/** Opslag die nu in gebruik is (actieve transfers en lopende uploads). */
export async function storageInUse(): Promise<number> {
  const r = await db.transfer.aggregate({ where: { status: { in: ["ACTIVE", "DRAFT"] }, filesDeletedAt: null }, _sum: { totalBytes: true } });
  return Number(r._sum.totalBytes ?? 0);
}

const safeName = (n: string) => n.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "bestand";

export const transferSchema = z.object({
  title: z.string().trim().max(120).optional().transform((v) => v || null),
  message: z.string().trim().max(2000).optional().transform((v) => v || null),
  recipients: z.array(z.string().trim().toLowerCase()).max(20, "Maximaal 20 ontvangers").transform((l) => [...new Set(l.filter(Boolean))])
    .refine((l) => l.every((e) => emailSchema.safeParse(e).success), "Een van de e-mailadressen is ongeldig"),
  expiresInDays: z.coerce.number().int().min(1, "Minimaal 1 dag").max(TRANSFER_LIMITS.maxDays, `Maximaal ${TRANSFER_LIMITS.maxDays} dagen`),
  password: z.string().max(128).optional().transform((v) => v || null).refine((v) => v === null || v.length >= 6, "Een wachtwoord heeft minimaal 6 tekens"),
  clientId: z.string().trim().optional().transform((v) => v || null),
  projectId: z.string().trim().optional().transform((v) => v || null),
  notifyOnDownload: z.boolean().default(true),
  files: z.array(z.object({ name: z.string().min(1).max(255), size: z.number().int().positive("Lege bestanden kunnen niet worden verstuurd"), type: z.string().max(200).default("") }))
    .min(1, "Kies minstens één bestand"), // geen maximum aantal; de grootte per bestand en per transfer is wel begrensd
});
export type TransferInput = z.infer<typeof transferSchema>;

/**
 * Stap 1: transfer klaarzetten en per bestand een ondertekende uploadlink teruggeven.
 * Controleert de limieten per bestand, per transfer en de totale opslag (kostenbeheersing).
 */
export async function createTransferDraft(actor: CurrentUser, v: TransferInput) {
  if (storageMode() === "none") throw new UserFacingError("De opslag voor de transfertool is nog niet ingesteld. Vraag een beheerder om de S3/R2-gegevens in te vullen.");
  const total = v.files.reduce((s, f) => s + f.size, 0);
  const tooBig = v.files.find((f) => f.size > TRANSFER_LIMITS.maxFileBytes);
  if (tooBig) throw new FieldError("files", `${tooBig.name} is groter dan ${env.TRANSFER_MAX_FILE_GB} GB`);
  if (total > TRANSFER_LIMITS.maxTotalBytes) throw new FieldError("files", `Samen maximaal ${env.TRANSFER_MAX_TOTAL_GB} GB per transfer`);
  if ((await storageInUse()) + total > TRANSFER_LIMITS.storageCapBytes) throw new UserFacingError("De opslag voor transfers is vol. Trek oude transfers in of wacht tot ze verlopen.");
  const links = await resolveLinks(actor, { clientId: v.clientId, projectId: v.projectId, taskId: null });
  const t = await db.transfer.create({
    data: {
      token: newToken(24), title: v.title, message: v.message, recipients: v.recipients, senderId: actor.id, clientId: links.clientId, projectId: links.projectId,
      expiresAt: new Date(Date.now() + v.expiresInDays * 86_400_000), passwordHash: v.password ? await hashPassword(v.password) : null,
      totalBytes: BigInt(total), notifyOnDownload: v.notifyOnDownload,
    },
  });
  // In één keer aanmaken (ook bij honderden bestanden snel); volgorde blijft gelijk aan de invoer
  const data = v.files.map((f) => { const name = safeName(f.name); return { transferId: t.id, storageKey: `t/${t.id}/${newToken(9)}/${name}`, name, size: BigInt(f.size), contentType: f.type || "application/octet-stream" }; });
  const created = await db.transferFile.createManyAndReturn({ data, select: { id: true, storageKey: true } });
  const idByKey = new Map(created.map((f) => [f.storageKey, f.id]));
  // De browser koppelt uploads op volgorde aan de gekozen bestanden: dus exact de volgorde van de invoer
  const uploads: { fileId: string; url: string; name: string }[] = [];
  for (const d of data) uploads.push({ fileId: idByKey.get(d.storageKey)!, name: d.name, url: (await presignUpload(d.storageKey, Number(d.size))).url });
  return { id: t.id, uploads };
}

/** Stap 2: na uploaden controleren of alle bestanden er (volledig) zijn, activeren en eventueel mailen. */
export async function finalizeTransfer(actor: CurrentUser, transferId: string) {
  const t = await db.transfer.findUnique({ where: { id: transferId }, include: { files: true, sender: { select: { name: true } } } });
  if (!t || t.senderId !== actor.id) throw new ForbiddenError();
  if (t.status !== "DRAFT") throw new UserFacingError("Deze transfer is al verstuurd of ingetrokken.");
  // Controle per bestand, 8 tegelijk (bij veel bestanden anders te traag)
  const queue = [...t.files];
  const missing: string[] = [];
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const size = await objectSize(f.storageKey);
      if (size === null || size !== Number(f.size)) missing.push(f.name);
    }
  }));
  if (missing.length) throw new UserFacingError(`${missing.length === 1 ? `${missing[0]} is` : `${missing.length} bestanden zijn`} niet (volledig) geüpload. Probeer het opnieuw.`);
  await db.$transaction(async (tx) => {
    await tx.transferFile.updateMany({ where: { transferId }, data: { uploadedAt: new Date() } });
    await tx.transfer.update({ where: { id: transferId }, data: { status: "ACTIVE" } });
    await writeAudit({ action: "transfer.create", entityType: "transfer", entityId: transferId, actor, summary: `Transfer verstuurd: ${t.files.length} bestand(en), ${(Number(t.totalBytes) / 1024 ** 2).toFixed(1)} MB${t.recipients.length ? ` aan ${t.recipients.join(", ")}` : ""}` }, tx);
  });
  const link = transferLink(t.token);
  let mailed = 0;
  if (t.recipients.length && mailConfigured()) {
    const until = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(t.expiresAt);
    for (const to of t.recipients) {
      const r = await sendMail(to, `${t.sender.name} van De Leo Media heeft bestanden met je gedeeld${t.title ? `: ${t.title}` : ""}`,
        `${t.message ? `${t.message}\n\n` : ""}Download de bestanden via:\n${link}\n\nBeschikbaar tot ${until}.${t.passwordHash ? "\nDe bestanden zijn beveiligd met een wachtwoord; dat ontvang je apart." : ""}\n\nDe Leo Media`);
      if (r.sent) mailed++;
    }
  }
  return { link, mailed };
}

/** Intrekken: de link werkt direct niet meer en de bestanden worden verwijderd. */
export async function revokeTransfer(actor: CurrentUser, transferId: string) {
  const where = await transferScopeWhere(actor);
  const t = where ? await db.transfer.findFirst({ where: { AND: [{ id: transferId }, where] }, include: { files: true } }) : null;
  if (!t) throw new ForbiddenError();
  if (t.senderId !== actor.id && scopeFor(actor, "transfers.verwijderen") !== "alles") throw new ForbiddenError();
  if (t.status === "REVOKED" || t.status === "EXPIRED") throw new UserFacingError("Deze transfer is al niet meer beschikbaar.");
  await deleteObjects(t.files.map((f) => f.storageKey));
  await db.transfer.update({ where: { id: transferId }, data: { status: "REVOKED", revokedAt: new Date(), filesDeletedAt: new Date() } });
  await writeAudit({ action: "transfer.revoke", entityType: "transfer", entityId: transferId, actor, summary: `Transfer ingetrokken${t.title ? `: ${t.title}` : ""}` });
}

/**
 * Ingetrokken of verlopen transfers uit het overzicht verwijderen (naar de prullenbak).
 * De bestanden zijn dan al weg; dit ruimt alleen de regel op. Actieve transfers eerst intrekken.
 * Zonder ids: alle ingetrokken en verlopen transfers die de gebruiker mag verwijderen.
 */
export async function deleteTransfers(actor: CurrentUser, ids?: string[]) {
  const where = await transferScopeWhere(actor);
  if (!where) throw new ForbiddenError();
  const all = scopeFor(actor, "transfers.verwijderen") === "alles";
  const now = new Date();
  const rows = await db.transfer.findMany({
    where: { AND: [where, { deletedAt: null }, ids ? { id: { in: ids } } : {}, all ? {} : { senderId: actor.id }] },
    select: { id: true, title: true, status: true, expiresAt: true, files: { select: { name: true, storageKey: true }, take: 1 } },
  });
  if (ids && rows.length !== ids.length) throw new ForbiddenError();
  const done = rows.filter((t) => t.status === "REVOKED" || t.status === "EXPIRED" || (t.status === "ACTIVE" && t.expiresAt < now));
  if (ids && done.length !== rows.length) throw new UserFacingError("Een actieve transfer kun je niet verwijderen. Trek hem eerst in.");
  if (!done.length) return 0;
  // Verlopen maar nog niet opgeruimd: bestanden nu weghalen.
  const stale = done.filter((t) => t.status === "ACTIVE");
  for (const t of stale) {
    const files = await db.transferFile.findMany({ where: { transferId: t.id }, select: { storageKey: true } });
    await deleteObjects(files.map((f) => f.storageKey));
    await db.transfer.update({ where: { id: t.id }, data: { status: "EXPIRED", filesDeletedAt: now } });
  }
  await db.transfer.updateMany({ where: { id: { in: done.map((t) => t.id) } }, data: { deletedAt: now } });
  for (const t of done) {
    await writeAudit({ action: "transfer.delete", entityType: "transfer", entityId: t.id, actor, summary: `Transfer naar de prullenbak${t.title ? `: ${t.title}` : t.files[0] ? `: ${t.files[0].name}` : ""}` });
  }
  return done.length;
}

/**
 * Opruimen (dagelijks via cron en terloops bij gebruik): verlopen transfers → bestanden verwijderen;
 * niet afgeronde uploads ouder dan 24 uur → helemaal verwijderen. De metadata blijft voor de historie.
 */
export async function cleanupTransfers(now = new Date()) {
  const expired = await db.transfer.findMany({ where: { status: "ACTIVE", expiresAt: { lt: now } }, include: { files: true }, take: 200 });
  for (const t of expired) {
    await deleteObjects(t.files.map((f) => f.storageKey));
    await db.transfer.update({ where: { id: t.id }, data: { status: "EXPIRED", filesDeletedAt: now } });
  }
  const drafts = await db.transfer.findMany({ where: { status: "DRAFT", createdAt: { lt: new Date(now.getTime() - 86_400_000) } }, include: { files: true }, take: 200 });
  for (const t of drafts) {
    await deleteObjects(t.files.map((f) => f.storageKey));
    await db.transfer.delete({ where: { id: t.id } });
  }
  return { expired: expired.length, drafts: drafts.length };
}

// ───────────────────────── Publieke downloadpagina ─────────────────────────

const cookieSig = (id: string) => createHmac("sha256", `${env.AUTH_SECRET}:transfer`).update(id).digest("base64url");
export const passwordCookieName = (id: string) => `dlm_tr_${id}`;
export const passwordCookieValue = (id: string) => cookieSig(id);
export function hasPasswordCookie(id: string, value: string | undefined) {
  if (!value) return false;
  const a = Buffer.from(cookieSig(id)), b = Buffer.from(value);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Transfer via de link; verlopen transfers worden direct opgeruimd. */
export async function publicTransfer(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const t = await db.transfer.findUnique({ where: { token }, include: { files: { where: { uploadedAt: { not: null } }, orderBy: { name: "asc" } }, sender: { select: { name: true } } } });
  if (!t || t.status === "DRAFT") return null;
  if (t.status === "ACTIVE" && t.expiresAt < new Date()) {
    await cleanupTransfers();
    return { ...t, status: "EXPIRED" as const };
  }
  return t;
}

/** Wachtwoord controleren; na 10 foute pogingen 15 minuten geblokkeerd (tegen raden). */
export async function checkTransferPassword(token: string, password: string): Promise<"ok" | "wrong" | "locked" | "gone"> {
  const t = await publicTransfer(token);
  if (!t || t.status !== "ACTIVE" || !t.passwordHash) return "gone";
  if (t.passwordLockedUntil && t.passwordLockedUntil > new Date()) return "locked";
  if (await verifyPassword(t.passwordHash, password)) {
    if (t.failedPasswordCount) await db.transfer.update({ where: { id: t.id }, data: { failedPasswordCount: 0, passwordLockedUntil: null } });
    return "ok";
  }
  const count = t.failedPasswordCount + 1;
  const lock = count >= 10;
  await db.transfer.update({ where: { id: t.id }, data: { failedPasswordCount: lock ? 0 : count, passwordLockedUntil: lock ? new Date(Date.now() + 15 * 60_000) : undefined } });
  return lock ? "locked" : "wrong";
}

/** Download registreren (IP alleen gehasht) en de afzender eenmalig laten weten dat er is gedownload. */
export async function recordDownload(t: { id: string; senderId: string; title: string | null; notifyOnDownload: boolean }, fileId: string | null, ip: string | null, userAgent: string | null) {
  const first = (await db.transferDownload.count({ where: { transferId: t.id } })) === 0;
  await db.transferDownload.create({ data: { transferId: t.id, fileId, ipHash: ip ? sha256(`${env.AUTH_SECRET}:${ip}`).slice(0, 32) : null, userAgent: userAgent?.slice(0, 200) ?? null } });
  if (first && t.notifyOnDownload) {
    const sent = await notify([{ userId: t.senderId, type: "transfer.downloaded", title: `Je transfer is gedownload${t.title ? `: ${t.title}` : ""}`, href: `/tools/transfer?open=${t.id}` }]);
    await emailNotifications(sent);
  }
}

export { presignDownload };

/** Historie: eigen transfers (of alles met scope "alles"), nieuwste eerst, inclusief downloadlog. */
export async function listTransfers(u: CurrentUser, filter: { clientId?: string; projectId?: string } = {}) {
  const where = await transferScopeWhere(u);
  if (!where) return [];
  const rows = await db.transfer.findMany({
    where: { AND: [where, { status: { not: "DRAFT" }, deletedAt: null }, filter.clientId ? { clientId: filter.clientId } : {}, filter.projectId ? { projectId: filter.projectId } : {}] },
    orderBy: { createdAt: "desc" }, take: 200,
    include: {
      files: { orderBy: { name: "asc" }, select: { id: true, name: true, size: true } },
      downloads: { orderBy: { at: "desc" }, take: 100, select: { id: true, at: true, fileId: true, userAgent: true } },
      sender: { select: { id: true, name: true } }, client: { select: { id: true, name: true } }, project: { select: { id: true, name: true } },
    },
  });
  const now = new Date();
  return rows.map((t) => ({
    id: t.id, title: t.title, message: t.message, recipients: t.recipients, link: transferLink(t.token),
    status: t.status === "ACTIVE" && t.expiresAt < now ? ("EXPIRED" as const) : t.status,
    createdAt: t.createdAt.toISOString(), expiresAt: t.expiresAt.toISOString(), revokedAt: t.revokedAt?.toISOString() ?? null,
    hasPassword: !!t.passwordHash, totalBytes: Number(t.totalBytes), notifyOnDownload: t.notifyOnDownload,
    files: t.files.map((f) => ({ id: f.id, name: f.name, size: Number(f.size) })),
    downloads: t.downloads.map((d) => ({ id: d.id, at: d.at.toISOString(), fileName: t.files.find((f) => f.id === d.fileId)?.name ?? "Alle bestanden", userAgent: d.userAgent })),
    sender: t.sender, client: t.client, project: t.project, mine: t.senderId === u.id,
  }));
}
export type TransferRow = Awaited<ReturnType<typeof listTransfers>>[number];
