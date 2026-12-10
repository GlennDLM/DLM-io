"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import type { Block, ReportStatusKey } from "@/lib/reports";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  approveReport, archiveReport, createReport, createTemplate, deleteReport, deleteSchedule, deleteTemplate, fillFromWorkspace, finishReportImage,
  imageSchema, metaSchema, reopenReport, reportImageUrl, reportSchema, revokeShare, runSchedule, saveBlocks, saveSchedule, scheduleSchema,
  setReportStatus, shareReport, shareSchema, startReportImage, templateSchema, updateReportMeta, updateTemplate,
} from "@/server/reports";

const refresh = (id?: string) => { revalidatePath("/rapportages", "layout"); if (id) revalidatePath(`/rapportages/${id}`); revalidatePath("/klanten", "layout"); };
const invalid = { ok: false as const, message: "Controleer de gemarkeerde velden." };

export async function createReportAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.aanmaken");
    const parsed = reportSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const r = await createReport(actor, parsed.data);
    refresh();
    return { ok: true, message: "Rapportage aangemaakt.", data: { id: r.id } };
  });
}

export async function updateMetaAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    const parsed = metaSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await updateReportMeta(actor, id, parsed.data);
    refresh(id);
    return { ok: true, message: "Gegevens opgeslagen." };
  });
}

export async function saveBlocksAction(id: string, blocks: Block[]): Promise<ActionResult<{ savedAt: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    const data = await saveBlocks(actor, id, blocks);
    return { ok: true, message: "Opgeslagen.", data };
  });
}

export async function setStatusAction(id: string, status: ReportStatusKey): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    await setReportStatus(actor, id, status);
    refresh(id);
    return { ok: true, message: "Status bijgewerkt." };
  });
}

export async function approveAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.goedkeuren");
    await approveReport(actor, id);
    refresh(id);
    return { ok: true, message: "Rapportage goedgekeurd. Deze versie ligt nu vast en kan worden gedeeld." };
  });
}

export async function reopenAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    await reopenReport(actor, id);
    refresh(id);
    return { ok: true, message: "Rapportage heropend. Eerder gedeelde versies blijven ongewijzigd." };
  });
}

export async function archiveAction(id: string, archive: boolean): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    await archiveReport(actor, id, archive);
    refresh(id);
    return { ok: true, message: archive ? "Rapportage gearchiveerd." : "Rapportage uit het archief gehaald." };
  });
}

export async function shareAction(id: string, input: unknown): Promise<ActionResult<{ url: string; mailed: number }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.publiceren");
    const parsed = shareSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const r = await shareReport(actor, id, parsed.data);
    refresh(id);
    return { ok: true, message: r.mailed ? `Gedeeld en gemaild aan ${r.mailed} ontvanger(s).` : "Link aangemaakt. Kopieer hem om te delen.", data: { url: r.url, mailed: r.mailed } };
  });
}

export async function revokeShareAction(shareId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.publiceren");
    await revokeShare(actor, shareId);
    refresh();
    return { ok: true, message: "Link ingetrokken. Hij werkt niet meer." };
  });
}

export async function deleteReportAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.verwijderen");
    await deleteReport(actor, id);
    refresh();
    return { ok: true, message: "Rapportage naar de prullenbak verplaatst." };
  });
}

export async function fillFromWorkspaceAction(id: string, blockId: string): Promise<ActionResult<{ block: Block }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    const block = await fillFromWorkspace(actor, id, blockId);
    return { ok: true, message: "Gegevens uit de Workspace opgehaald.", data: { block } };
  });
}

export async function startImageAction(id: string, f: unknown): Promise<ActionResult<{ fileId: string; url: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    const parsed = imageSchema.safeParse(f);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Ongeldig bestand." };
    return { ok: true, message: "", data: await startReportImage(actor, id, parsed.data) };
  });
}

export async function finishImageAction(reportId: string, fileId: string): Promise<ActionResult<{ url: string | null }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.bewerken");
    await finishReportImage(actor, fileId);
    return { ok: true, message: "Afbeelding toegevoegd.", data: { url: await reportImageUrl(reportId, fileId) } };
  });
}

// ── Sjablonen

export async function createTemplateAction(input: unknown, fromReportId?: string | null): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = templateSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const t = await createTemplate(actor, parsed.data, fromReportId);
    refresh();
    return { ok: true, message: fromReportId ? "Sjabloon opgeslagen op basis van deze rapportage (zonder ingevulde cijfers en teksten)." : "Sjabloon aangemaakt.", data: { id: t.id } };
  });
}

export async function updateTemplateAction(id: string, input: unknown, blocks?: Block[]): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = templateSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await updateTemplate(actor, id, parsed.data, blocks);
    refresh();
    return { ok: true, message: "Sjabloon opgeslagen." };
  });
}

export async function deleteTemplateAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    await deleteTemplate(actor, id);
    refresh();
    return { ok: true, message: "Sjabloon verwijderd. Bestaande rapportages blijven ongewijzigd." };
  });
}

// ── Planning

export async function saveScheduleAction(id: string | null, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.aanmaken");
    const parsed = scheduleSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const r = await saveSchedule(actor, id, parsed.data);
    refresh();
    return { ok: true, message: r.created ? "Planning opgeslagen. De rapportage voor de afgelopen periode is klaargezet." : "Planning opgeslagen." };
  });
}

export async function deleteScheduleAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rapportages.aanmaken");
    await deleteSchedule(actor, id);
    refresh();
    return { ok: true, message: "Planning gestopt. Bestaande rapportages blijven bestaan." };
  });
}

export async function runScheduleAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    await requireActionPermission("rapportages.aanmaken");
    const n = await runSchedule(id);
    refresh();
    return { ok: true, message: n ? "Rapportage voor de afgelopen periode klaargezet." : "De rapportage voor de afgelopen periode bestaat al (of de planning start later)." };
  });
}
