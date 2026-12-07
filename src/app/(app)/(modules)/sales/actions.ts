"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { formatClientNumber } from "@/lib/clients";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  QuoteFieldError, createQuote, linesSchema, newVersion, projectFromQuote, quoteSchema, reviewQuote, saveQuote, sendQuote, softDeleteQuote, submitForReview,
} from "@/server/quotes";
import {
  SalesFieldError, activitySchema, addLeadActivity, convertLead, createLead, deleteStage, moveLead, moveStage, parseLeadForm, saveStage, softDeleteLead, stageSchema, updateLead,
} from "@/server/sales";
import { ServiceFieldError, deleteService, saveService, serviceSchema } from "@/server/services";

const fieldErr = (e: unknown) => {
  if (e instanceof SalesFieldError || e instanceof ServiceFieldError || e instanceof QuoteFieldError) return { ok: false as const, message: e.message, fieldErrors: { [e.field]: e.message } };
  throw e;
};
const refresh = () => revalidatePath("/sales", "layout");

// ───────────────────────── Diensten ─────────────────────────

export async function saveServiceAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const actor = await requireActionPermission(id ? "diensten.bewerken" : "diensten.aanmaken");
    const parsed = serviceSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    try { await saveService(actor, id, parsed.data); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: id ? "Dienst bijgewerkt." : "Dienst toegevoegd." };
  });
}

export async function deleteServiceAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("diensten.verwijderen");
    await deleteService(actor, id);
    refresh();
    return { ok: true, message: "Dienst verwijderd. Bestaande offertes blijven ongewijzigd." };
  });
}

// ───────────────────────── Leads en kansen ─────────────────────────

export async function saveLeadAction(_prev: ActionResult<{ id: string }>, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const actor = await requireActionPermission(id ? "sales.bewerken" : "sales.aanmaken");
    const parsed = parseLeadForm(fd);
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    try {
      if (id) { await updateLead(actor, id, parsed.data); refresh(); return { ok: true, message: "Opgeslagen.", data: { id } }; }
      const l = await createLead(actor, parsed.data);
      refresh();
      revalidatePath("/klanten", "layout");
      return { ok: true, message: parsed.data.kind === "OPPORTUNITY" ? "Kans gesignaleerd." : "Lead aangemaakt.", data: { id: l.id } };
    } catch (e) { return fieldErr(e); }
  });
}

export async function moveLeadAction(id: string, stageId: string, lostReason?: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("sales.bewerken");
    try { await moveLead(actor, id, stageId, lostReason); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: "Fase bijgewerkt." };
  });
}

export async function addActivityAction(leadId: string, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("sales.bewerken");
    const parsed = activitySchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    await addLeadActivity(actor, leadId, parsed.data);
    refresh();
    return { ok: true, message: "Vastgelegd in de historie." };
  });
}

export async function convertLeadAction(id: string): Promise<ActionResult<{ clientId: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("sales.bewerken");
    const r = await convertLead(actor, id);
    refresh();
    revalidatePath("/klanten", "layout");
    return { ok: true, message: r.created ? `Klant ${r.client.name} (${formatClientNumber(r.client.number)}) aangemaakt.` : `Gekoppeld aan bestaande klant ${r.client.name}; er is geen tweede dossier gemaakt.`, data: { clientId: r.client.id } };
  });
}

export async function deleteLeadAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("sales.verwijderen");
    await softDeleteLead(actor, id);
    refresh();
    return { ok: true, message: "Naar de prullenbak verplaatst." };
  });
}

// ───────────────────────── Pipelinefases ─────────────────────────

export async function saveStageAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("sales.bewerken");
    const parsed = stageSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const id = String(fd.get("id") ?? "") || null;
    try { await saveStage(actor, id, parsed.data); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: id ? "Fase bijgewerkt." : "Fase toegevoegd." };
  });
}

export async function moveStageAction(id: string, dir: -1 | 1): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("sales.bewerken"); await moveStage(actor, id, dir); refresh(); return { ok: true, message: "Volgorde aangepast." }; });
}

export async function deleteStageAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("sales.bewerken"); await deleteStage(actor, id); refresh(); return { ok: true, message: "Fase verwijderd." }; });
}

// ───────────────────────── Offertes ─────────────────────────

export async function createQuoteAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  let id: string | null = null;
  const r = await guard(async () => {
    const actor = await requireActionPermission("offertes.aanmaken");
    const parsed = quoteSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    try { id = (await createQuote(actor, parsed.data)).id; } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: "" };
  });
  if (r.ok && id) redirect(`/sales/offertes/${id}`);
  return r;
}

export async function saveQuoteAction(id: string, header: Record<string, unknown>, lines: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("offertes.bewerken");
    const h = quoteSchema.safeParse(header);
    if (!h.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(h.error) };
    const l = linesSchema.safeParse(lines);
    if (!l.success) return { ok: false, message: l.error.issues[0]?.message ?? "Controleer de regels.", fieldErrors: { lines: l.error.issues[0]?.message ?? "Controleer de regels" } };
    try { await saveQuote(actor, id, h.data, l.data); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: "Offerte opgeslagen." };
  });
}

export async function submitReviewAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("offertes.bewerken"); await submitForReview(actor, id); refresh(); return { ok: true, message: "Ter controle aangeboden." }; });
}

export async function reviewQuoteAction(id: string, approve: boolean, note: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("offertes.goedkeuren");
    try { await reviewQuote(actor, id, approve, note || null); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: approve ? "Offerte goedgekeurd." : "Teruggezet naar concept met je opmerking." };
  });
}

export async function sendQuoteAction(id: string): Promise<ActionResult<{ url: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("offertes.bewerken");
    let r;
    try { r = await sendQuote(actor, id); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: r.mailed ? "Offerte verstuurd per e-mail." : "Offerte klaar om te delen. Kopieer de klantlink.", data: { url: r.url } };
  });
}

export async function newVersionAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("offertes.bewerken"); await newVersion(actor, id); refresh(); return { ok: true, message: "Nieuwe versie gestart. De vorige versie blijft bewaard." }; });
}

export async function deleteQuoteAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("offertes.verwijderen"); await softDeleteQuote(actor, id); refresh(); return { ok: true, message: "Offerte naar de prullenbak verplaatst." }; });
}

export async function projectFromQuoteAction(id: string): Promise<ActionResult<{ projectId: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("offertes.bekijken");
    const p = await projectFromQuote(actor, id);
    refresh();
    revalidatePath("/projecten", "layout");
    return { ok: true, message: p.existed ? `Er bestaat al een project voor deze offerte: ${p.name}.` : `Project ${p.name} aangemaakt.`, data: { projectId: p.id } };
  });
}

export async function handoverAction(id: string): Promise<ActionResult<{ href: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("offertes.bekijken");
    const { handoverFromQuote } = await import("@/server/onboarding");
    const r = await handoverFromQuote(actor, id);
    refresh();
    revalidatePath("/projecten", "layout"); revalidatePath("/klanten", "layout");
    const href = r.onboardingId ? `/klanten/onboarding/${r.onboardingId}` : r.projectId ? `/projecten/${r.projectId}` : `/sales/contracten/${r.contractId}`;
    const text = r.summary.join(", ");
    return { ok: true, message: `Overgedragen: ${text.charAt(0).toUpperCase()}${text.slice(1)}.`, data: { href } };
  });
}
