"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { DECISION_AUTHORITY, NOTE_TYPES, normalizeUrl, type ClientHealthKey, type DecisionAuthorityKey, type NoteTypeKey } from "@/lib/clients";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard, UserFacingError } from "@/server/auth/guard";
import { emailSchema } from "@/server/auth/policy";
import {
  createClient, FieldError, findClientFor, logClientEvent, parseClientForm, removeClientMember, saveClientMember, setClientHealth, softDeleteClient, updateClient,
} from "@/server/clients";
import { importClients as runImport, type ImportReport } from "@/server/client-import";

const invalid = (error: z.ZodError) => ({ ok: false as const, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(error) });

async function withFieldErrors<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
}

const refresh = (id?: string) => {
  revalidatePath("/klanten");
  if (id) revalidatePath(`/klanten/${id}`);
};

// ───────────────────────── Klant ─────────────────────────

export async function saveClient(_p: ActionResult<{ id: string }>, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const parsed = parseClientForm(fd);
    if (!parsed.success) return invalid(parsed.error);
    if (id) {
      const actor = await requireActionPermission("klanten.bewerken");
      await updateClient(actor, id, parsed.data);
      refresh(id);
      return { ok: true, message: "Klantgegevens opgeslagen.", data: { id } };
    }
    const actor = await requireActionPermission("klanten.aanmaken");
    const c = await createClient(actor, parsed.data, { allowDuplicate: fd.get("allowDuplicate") === "on" });
    refresh();
    return { ok: true, message: `${c.name} is aangemaakt.`, data: { id: c.id } };
  }));
}

export async function deleteClient(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.verwijderen");
    const c = await softDeleteClient(actor, id);
    refresh(id);
    revalidatePath("/prullenbak");
    return { ok: true, message: `${c.name} staat in de prullenbak.` };
  });
}

export async function saveHealth(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const id = String(fd.get("clientId") ?? "");
    const h = String(fd.get("health") ?? "");
    await setClientHealth(actor, id, (h || null) as ClientHealthKey | null, String(fd.get("reason") ?? ""));
    refresh(id);
    return { ok: true, message: "Klantgezondheid bijgewerkt." };
  }));
}

// ───────────────────────── Team bij de klant ─────────────────────────

export async function saveMember(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("klanten.toewijzen");
    const clientId = String(fd.get("clientId") ?? "");
    const userId = String(fd.get("userId") ?? "");
    if (!userId) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { userId: "Kies een medewerker" } };
    const role = String(fd.get("role") ?? "").trim().slice(0, 60) || null;
    const u = await saveClientMember(actor, clientId, { userId, role, disciplineIds: fd.getAll("disciplineIds").map(String) });
    refresh(clientId);
    return { ok: true, message: `Team bijgewerkt: ${u.name}.` };
  }));
}

export async function removeMember(clientId: string, userId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.toewijzen");
    const u = await removeClientMember(actor, clientId, userId);
    refresh(clientId);
    return { ok: true, message: `${u.name} is uit het team gehaald.` };
  });
}

// ───────────────────────── Contactpersonen ─────────────────────────

const optText = (max: number) => z.string().trim().max(max, `Maximaal ${max} tekens`).transform((v) => v || null);
const contactSchema = z.object({
  firstName: z.string().trim().min(1, "Vul een voornaam in").max(60),
  lastName: z.string().trim().max(80).default(""),
  jobTitle: optText(120),
  email: z.string().trim().toLowerCase().transform((v) => v || null).refine((v) => v === null || emailSchema.safeParse(v).success, "Ongeldig e-mailadres"),
  phone: optText(30).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer"),
  responsibilities: optText(500),
  preferredChannel: optText(40),
  decisionAuthority: z.enum(Object.keys(DECISION_AUTHORITY) as [DecisionAuthorityKey, ...DecisionAuthorityKey[]]).default("NONE"),
  notes: optText(2000),
});
const flag = (fd: FormData, k: string) => fd.get(k) === "on";

export async function saveContact(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const clientId = String(fd.get("clientId") ?? "");
    const id = String(fd.get("id") ?? "") || null;
    await findClientFor(actor, clientId, "klanten.bewerken");
    const parsed = contactSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return invalid(parsed.error);
    const data = { ...parsed.data, isPrimary: flag(fd, "isPrimary"), isFinancial: flag(fd, "isFinancial"), isMarketing: flag(fd, "isMarketing"), canApprove: flag(fd, "canApprove") };
    const name = `${data.firstName} ${data.lastName}`.trim();
    await db.$transaction(async (tx) => {
      let savedId = id;
      if (id) {
        const before = await tx.clientContact.findFirst({ where: { id, clientId, deletedAt: null } });
        if (!before) throw new UserFacingError("Deze contactpersoon bestaat niet meer.");
        await tx.clientContact.update({ where: { id }, data });
        await logClientEvent(tx, clientId, actor, "contact.updated", `Contactpersoon ${name} bijgewerkt`);
      } else {
        savedId = (await tx.clientContact.create({ data: { ...data, clientId } })).id;
        await logClientEvent(tx, clientId, actor, "contact.added", `Contactpersoon ${name} toegevoegd`);
      }
      // Er is hooguit één primaire contactpersoon per klant.
      if (data.isPrimary) await tx.clientContact.updateMany({ where: { clientId, isPrimary: true, id: { not: savedId! } }, data: { isPrimary: false } });
      await writeAudit({ action: id ? "client.contact.update" : "client.contact.create", entityType: "client", entityId: clientId, actor, summary: `Contactpersoon ${name} ${id ? "bijgewerkt" : "toegevoegd"}` }, tx);
    });
    refresh(clientId);
    return { ok: true, message: id ? "Contactpersoon opgeslagen." : `${name} is toegevoegd.` };
  });
}

export async function deleteContact(clientId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    await findClientFor(actor, clientId, "klanten.bewerken");
    const c = await db.clientContact.findFirst({ where: { id, clientId, deletedAt: null } });
    if (!c) return { ok: false, message: "Deze contactpersoon bestaat niet meer." };
    const name = `${c.firstName} ${c.lastName}`.trim();
    await db.$transaction(async (tx) => {
      await tx.clientContact.update({ where: { id }, data: { deletedAt: new Date(), isPrimary: false } });
      await logClientEvent(tx, clientId, actor, "contact.removed", `Contactpersoon ${name} verwijderd`);
      await writeAudit({ action: "client.contact.delete", entityType: "client", entityId: clientId, actor, summary: `Contactpersoon ${name} verwijderd` }, tx);
    });
    refresh(clientId);
    return { ok: true, message: `${name} is verwijderd.` };
  });
}

// ───────────────────────── Vestigingen en websites ─────────────────────────

const locationSchema = z.object({
  name: z.string().trim().min(1, "Vul een naam in (bijv. Hoofdkantoor)").max(100),
  addressLine: optText(160),
  postalCode: optText(12),
  city: optText(80),
  phone: optText(30).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Ongeldig telefoonnummer"),
});

export async function saveLocation(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const clientId = String(fd.get("clientId") ?? "");
    const id = String(fd.get("id") ?? "") || null;
    await findClientFor(actor, clientId, "klanten.bewerken");
    const parsed = locationSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return invalid(parsed.error);
    await db.$transaction(async (tx) => {
      if (id) {
        const n = await tx.clientLocation.updateMany({ where: { id, clientId }, data: parsed.data });
        if (!n.count) throw new UserFacingError("Deze vestiging bestaat niet meer.");
      } else {
        await tx.clientLocation.create({ data: { ...parsed.data, clientId } });
        await logClientEvent(tx, clientId, actor, "location.added", `Vestiging ${parsed.data.name} toegevoegd`);
      }
      await writeAudit({ action: "client.location", entityType: "client", entityId: clientId, actor, summary: `Vestiging ${parsed.data.name} ${id ? "bijgewerkt" : "toegevoegd"}` }, tx);
    });
    refresh(clientId);
    return { ok: true, message: "Vestiging opgeslagen." };
  });
}

export async function deleteLocation(clientId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    await findClientFor(actor, clientId, "klanten.bewerken");
    const l = await db.clientLocation.findFirst({ where: { id, clientId } });
    if (!l) return { ok: false, message: "Deze vestiging bestaat niet meer." };
    await db.$transaction(async (tx) => {
      await tx.clientLocation.delete({ where: { id } });
      await logClientEvent(tx, clientId, actor, "location.removed", `Vestiging ${l.name} verwijderd`);
      await writeAudit({ action: "client.location", entityType: "client", entityId: clientId, actor, summary: `Vestiging ${l.name} verwijderd`, changes: { vestiging: { van: [l.name, l.addressLine, l.postalCode, l.city].filter(Boolean).join(", "), naar: null } } }, tx);
    });
    refresh(clientId);
    return { ok: true, message: "Vestiging verwijderd." };
  });
}

export async function saveWebsite(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const clientId = String(fd.get("clientId") ?? "");
    await findClientFor(actor, clientId, "klanten.bewerken");
    const url = normalizeUrl(String(fd.get("url") ?? ""));
    if (!url) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { url: "Ongeldige website (bijv. voorbeeld.nl)" } };
    const label = String(fd.get("label") ?? "").trim().slice(0, 60) || null;
    await db.$transaction(async (tx) => {
      await tx.clientWebsite.create({ data: { clientId, url, label, createdById: actor.id } });
      await logClientEvent(tx, clientId, actor, "website.added", `Website ${url} toegevoegd`);
    });
    refresh(clientId);
    return { ok: true, message: "Website toegevoegd." };
  });
}

export async function deleteWebsite(clientId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    await findClientFor(actor, clientId, "klanten.bewerken");
    const w = await db.clientWebsite.findFirst({ where: { id, clientId, deletedAt: null } });
    if (!w) return { ok: false, message: "Deze website bestaat niet meer." };
    // Zacht verwijderen: briefing, sitemap en onderhoud (werkplek Webdesign) blijven herstelbaar via de prullenbak.
    await db.$transaction(async (tx) => {
      await tx.clientWebsite.update({ where: { id }, data: { deletedAt: new Date() } });
      await tx.websiteEvent.create({ data: { websiteId: id, summary: "Verwijderd via de klantkaart", actorId: actor.id, actorLabel: actor.name } });
      await logClientEvent(tx, clientId, actor, "website.removed", `Website ${w.url} verwijderd`);
    });
    refresh(clientId);
    return { ok: true, message: "Website naar de prullenbak verplaatst." };
  });
}

// ───────────────────────── Notities en contactmomenten ─────────────────────────

const noteSchema = z.object({
  type: z.enum(Object.keys(NOTE_TYPES) as [NoteTypeKey, ...NoteTypeKey[]]).default("NOTE"),
  body: z.string().trim().min(1, "Schrijf een notitie").max(5000, "Maximaal 5000 tekens"),
  occurredAt: z.string().trim().transform((v) => (v ? new Date(v) : new Date())).refine((d) => !isNaN(d.getTime()), "Ongeldige datum").refine((d) => d.getTime() <= Date.now() + 5 * 60_000, "Een contactmoment kan niet in de toekomst liggen"),
  contactId: z.string().trim().transform((v) => v || null),
});

export async function addNote(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const clientId = String(fd.get("clientId") ?? "");
    await findClientFor(actor, clientId, "klanten.bewerken");
    const parsed = noteSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return invalid(parsed.error);
    const v = parsed.data;
    if (v.contactId && !(await db.clientContact.findFirst({ where: { id: v.contactId, clientId, deletedAt: null } }))) throw new UserFacingError("Deze contactpersoon hoort niet bij deze klant.");
    await db.$transaction(async (tx) => {
      await tx.clientNote.create({ data: { clientId, type: v.type, body: v.body, occurredAt: v.occurredAt, contactId: v.contactId, authorId: actor.id } });
      if (NOTE_TYPES[v.type].contact) {
        const who = v.contactId ? await tx.clientContact.findUnique({ where: { id: v.contactId }, select: { firstName: true, lastName: true } }) : null;
        await logClientEvent(tx, clientId, actor, `note.${v.type.toLowerCase()}`, `${NOTE_TYPES[v.type].label}${who ? ` met ${`${who.firstName} ${who.lastName}`.trim()}` : ""} vastgelegd`);
      }
    });
    refresh(clientId);
    return { ok: true, message: NOTE_TYPES[v.type].contact ? "Contactmoment vastgelegd." : "Notitie toegevoegd." };
  });
}

/** Notities verwijderen of vastpinnen: auteur, of iemand met verwijderrechten op klanten. */
async function noteFor(clientId: string, id: string, perm: "klanten.bewerken" | "klanten.verwijderen") {
  const actor = await requireActionPermission("klanten.bewerken");
  await findClientFor(actor, clientId, "klanten.bewerken");
  const n = await db.clientNote.findFirst({ where: { id, clientId, deletedAt: null } });
  if (!n) throw new UserFacingError("Deze notitie bestaat niet meer.");
  if (perm === "klanten.verwijderen" && n.authorId !== actor.id) await requireActionPermission("klanten.verwijderen");
  return { actor, n };
}

export async function deleteNote(clientId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const { actor, n } = await noteFor(clientId, id, "klanten.verwijderen");
    await db.clientNote.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit({ action: "client.note.delete", entityType: "client", entityId: clientId, actor, summary: `${NOTE_TYPES[n.type].label} verwijderd`, changes: { notitie: { van: n.body.slice(0, 200), naar: null } } });
    refresh(clientId);
    return { ok: true, message: "Notitie verwijderd." };
  });
}

export async function toggleNotePin(clientId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const { n } = await noteFor(clientId, id, "klanten.bewerken");
    await db.clientNote.update({ where: { id }, data: { pinned: !n.pinned } });
    refresh(clientId);
    return { ok: true, message: n.pinned ? "Losgemaakt." : "Vastgepind bovenaan." };
  });
}

// ───────────────────────── CSV-import ─────────────────────────

export async function importClients(text: string, commit: boolean): Promise<ActionResult<ImportReport>> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.aanmaken");
    if (text.length > 2_000_000) return { ok: false, message: "Het bestand is te groot (max. 2 MB)." };
    const report = await runImport(actor, text, commit);
    if (commit) refresh();
    const msg = commit
      ? `${report.created} ${report.created === 1 ? "klant" : "klanten"} geïmporteerd${report.skipped ? `, ${report.skipped} overgeslagen` : ""}.`
      : `${report.valid} van ${report.total} regels kunnen worden geïmporteerd.`;
    return { ok: true, message: msg, data: report };
  });
}
