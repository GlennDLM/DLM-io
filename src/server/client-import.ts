import "server-only";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import {
  CLIENT_HEALTH, CLIENT_STATUS, csvToRecords, formatClientNumber, matchLabel, parseCsvDate, type CsvRecord,
} from "@/lib/clients";
import type { CurrentUser } from "@/server/auth/current-user";
import { clientSchema, hasWideScope, logClientEvent, scopeFor } from "@/server/clients";

export const MAX_IMPORT_ROWS = 2000;

export type ImportRow = { line: number; name: string; status: "nieuw" | "dubbel" | "fout"; message?: string };
export type ImportReport = { total: number; valid: number; created: number; skipped: number; unknownColumns: string[]; rows: ImportRow[] };

/**
 * CSV-import van klanten. Eerst altijd een controle (commit = false) met per regel
 * de uitkomst; pas bij commit worden nieuwe klanten aangemaakt. Dubbele klanten
 * (zelfde KvK-nummer of naam, ook binnen het bestand) worden overgeslagen, nooit overschreven.
 */
export async function importClients(actor: CurrentUser, text: string, commit: boolean): Promise<ImportReport> {
  const { records, unknown } = csvToRecords(text);
  if (!records.length) return { total: 0, valid: 0, created: 0, skipped: 0, unknownColumns: unknown, rows: [] };
  if (records.length > MAX_IMPORT_ROWS) {
    return { total: records.length, valid: 0, created: 0, skipped: records.length, unknownColumns: unknown,
      rows: [{ line: 1, name: "", status: "fout", message: `Maximaal ${MAX_IMPORT_ROWS} regels per import` }] };
  }

  const canAssign = !!scopeFor(actor, "klanten.toewijzen");
  const staff = await db.user.findMany({ where: { status: { not: "DEACTIVATED" } }, select: { id: true, name: true, email: true } });
  const findStaff = (v: string) => {
    const t = v.trim().toLowerCase();
    return staff.find((u) => u.email?.toLowerCase() === t || u.name.toLowerCase() === t);
  };
  const existing = await db.client.findMany({ where: { deletedAt: null }, select: { name: true, kvkNumber: true } });
  const names = new Set(existing.map((c) => c.name.toLowerCase()));
  const kvks = new Set(existing.map((c) => c.kvkNumber).filter(Boolean) as string[]);

  type Prepared = { line: number; data: ReturnType<typeof clientSchema.parse>; accountManagerId: string | null; health: keyof typeof CLIENT_HEALTH | null; contact: CsvRecord };
  const ok: Prepared[] = [];
  const rows: ImportRow[] = [];

  records.forEach((r, i) => {
    const line = i + 2; // regel 1 = kopregel
    const name = r.name ?? "";
    const fail = (message: string) => rows.push({ line, name, status: "fout", message });
    const status = r.status ? matchLabel(r.status, CLIENT_STATUS) : "ACTIVE";
    if (!status) return fail(`Onbekende status “${r.status}”`);
    const health = r.health ? matchLabel(r.health, CLIENT_HEALTH) : null;
    if (r.health && !health) return fail(`Onbekende gezondheid “${r.health}”`);
    const start = r.startDate ? parseCsvDate(r.startDate) : null;
    if (r.startDate && !start) return fail(`Ongeldige datum “${r.startDate}” (gebruik dd-mm-jjjj)`);
    let accountManagerId: string | null = null;
    if (r.accountManager) {
      const u = findStaff(r.accountManager);
      if (!u) return fail(`Accountmanager “${r.accountManager}” niet gevonden`);
      accountManagerId = u.id;
    }
    const parsed = clientSchema.safeParse({
      name, legalName: r.legalName ?? "", industry: r.industry ?? "", kvkNumber: r.kvkNumber ?? "", vatNumber: r.vatNumber ?? "",
      website: r.website ?? "", phone: r.phone ?? "", email: r.email ?? "", addressLine: r.addressLine ?? "", postalCode: r.postalCode ?? "",
      city: r.city ?? "", country: r.country ?? "", status, accountManagerId: "", memberIds: [],
      startDate: start ? start.toISOString().slice(0, 10) : "", source: r.source ?? "", tags: r.tags ?? "", internalNotes: "",
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return fail(`${String(issue.path[0] ?? "")}: ${issue.message}`.replace(/^: /, ""));
    }
    const v = parsed.data;
    if (r.contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.contactEmail)) return fail(`Ongeldig e-mailadres contactpersoon “${r.contactEmail}”`);
    if (names.has(v.name.toLowerCase()) || (v.kvkNumber && kvks.has(v.kvkNumber))) {
      rows.push({ line, name: v.name, status: "dubbel", message: "Bestaat al (zelfde naam of KvK-nummer) – overgeslagen" });
      return;
    }
    names.add(v.name.toLowerCase());
    if (v.kvkNumber) kvks.add(v.kvkNumber);
    rows.push({ line, name: v.name, status: "nieuw" });
    ok.push({ line, data: v, accountManagerId, health, contact: r });
  });

  const report: ImportReport = { total: records.length, valid: ok.length, created: 0, skipped: records.length - ok.length, unknownColumns: unknown, rows };
  if (!commit || !ok.length) return report;

  const wide = hasWideScope(actor, "klanten.bekijken");
  await db.$transaction(async (tx) => {
    for (const p of ok) {
      const v = p.data;
      const am = canAssign ? p.accountManagerId : actor.id;
      const [firstName, ...rest] = (p.contact.contactName ?? "").trim().split(/\s+/);
      const c = await tx.client.create({
        data: {
          name: v.name, legalName: v.legalName, industry: v.industry, kvkNumber: v.kvkNumber, vatNumber: v.vatNumber, website: v.website,
          phone: v.phone, email: v.email, addressLine: v.addressLine, postalCode: v.postalCode, city: v.city, country: v.country,
          status: v.status, startDate: v.startDate, source: v.source, tags: v.tags, accountManagerId: am, createdById: actor.id,
          ...(p.health ? { health: p.health, healthReason: "Overgenomen uit import", healthUpdatedAt: new Date(), healthUpdatedById: actor.id } : {}),
          ...(!wide && am !== actor.id ? { members: { create: [{ userId: actor.id }] } } : {}),
          ...(firstName ? { contacts: { create: [{ firstName, lastName: rest.join(" "), email: p.contact.contactEmail?.toLowerCase() || null, phone: p.contact.contactPhone || null, isPrimary: true }] } } : {}),
        },
      });
      await logClientEvent(tx, c.id, actor, "created", `Klant aangemaakt via CSV-import (${formatClientNumber(c.number)})`);
      report.created++;
    }
    await writeAudit({ action: "client.import", entityType: "client", actor, summary: `CSV-import: ${report.created} klanten aangemaakt, ${report.skipped} overgeslagen` }, tx);
  }, { timeout: 60_000 });
  return report;
}
