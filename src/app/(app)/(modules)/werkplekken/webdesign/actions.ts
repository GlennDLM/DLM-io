"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import type { PageStatusKey } from "@/lib/websites";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  addPage, briefingSchema, checklistSchema, createWebsite, deletePage, deleteWebsite, finishPortfolioImage, imageSchema, importSitemap, movePage,
  pageSchema, recordMaintenance, runSchema, saveBriefing, saveChecklist, setPageStatus, startPortfolioImage, updatePage, updateWebsite, websiteSchema,
} from "@/server/websites";

const refresh = () => { revalidatePath("/werkplekken", "layout"); revalidatePath("/klanten", "layout"); };
const invalid = { ok: false as const, message: "Controleer de gemarkeerde velden." };

export async function createWebsiteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.aanmaken");
    const parsed = websiteSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const w = await createWebsite(actor, parsed.data);
    refresh();
    return { ok: true, message: "Website toegevoegd.", data: { id: w.id } };
  });
}

export async function updateWebsiteAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = websiteSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await updateWebsite(actor, id, parsed.data);
    refresh();
    return { ok: true, message: "Website opgeslagen." };
  });
}

export async function deleteWebsiteAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.verwijderen");
    await deleteWebsite(actor, id);
    refresh();
    return { ok: true, message: "Website naar de prullenbak verplaatst." };
  });
}

export async function saveBriefingAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = briefingSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await saveBriefing(actor, id, parsed.data);
    refresh();
    return { ok: true, message: parsed.data.finalize ? "Briefing definitief gemaakt." : "Briefing opgeslagen." };
  });
}

export async function addPageAction(websiteId: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = pageSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await addPage(actor, websiteId, parsed.data);
    refresh();
    return { ok: true, message: "Pagina toegevoegd." };
  });
}

export async function updatePageAction(pageId: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = pageSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await updatePage(actor, pageId, parsed.data);
    refresh();
    return { ok: true, message: "Pagina opgeslagen." };
  });
}

export async function setPageStatusAction(pageId: string, status: PageStatusKey): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    await setPageStatus(actor, pageId, status);
    refresh();
    return { ok: true, message: "Status bijgewerkt." };
  });
}

export async function deletePageAction(pageId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    await deletePage(actor, pageId);
    refresh();
    return { ok: true, message: "Pagina verwijderd." };
  });
}

export async function movePageAction(pageId: string, dir: "up" | "down"): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    await movePage(actor, pageId, dir === "up" ? "up" : "down");
    refresh();
    return { ok: true, message: "" };
  });
}

export async function importSitemapAction(websiteId: string, text: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const n = await importSitemap(actor, websiteId, String(text ?? "").slice(0, 20000));
    refresh();
    return { ok: true, message: `${n} pagina${n === 1 ? "" : "'s"} toegevoegd.` };
  });
}

export async function recordMaintenanceAction(websiteId: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = runSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const r = await recordMaintenance(actor, websiteId, parsed.data);
    refresh();
    return { ok: true, message: r.next ? `Onderhoud vastgelegd. Volgende beurt: ${r.next.split("-").reverse().join("-")}.` : "Onderhoud vastgelegd." };
  });
}

export async function saveChecklistAction(items: string[]): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = checklistSchema.safeParse({ items });
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await saveChecklist(actor, parsed.data.items);
    refresh();
    return { ok: true, message: "Onderhoudschecklist opgeslagen." };
  });
}

export async function startPortfolioImageAction(id: string, f: unknown): Promise<ActionResult<{ fileId: string; url: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    const parsed = imageSchema.safeParse(f);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Ongeldig bestand." };
    return { ok: true, message: "", data: await startPortfolioImage(actor, id, parsed.data) };
  });
}

export async function finishPortfolioImageAction(fileId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("webdesign.bewerken");
    await finishPortfolioImage(actor, fileId);
    refresh();
    return { ok: true, message: "Afbeelding opgeslagen." };
  });
}
