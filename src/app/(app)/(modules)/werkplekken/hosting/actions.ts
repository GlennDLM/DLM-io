"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { formatDate } from "@/lib/format";
import { requireActionPermission } from "@/server/auth/current-user";
import { UserFacingError, guard } from "@/server/auth/guard";
import { assetSchema, createAsset, deleteAsset, importHostingCsv, recordRenewal, runCheck, setAssetStatus, updateAsset } from "@/server/hosting";

const refresh = () => { revalidatePath("/werkplekken", "layout"); revalidatePath("/klanten", "layout"); };
const invalid = { ok: false as const, message: "Controleer de gemarkeerde velden." };

export async function createAssetAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.aanmaken");
    const parsed = assetSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const a = await createAsset(actor, parsed.data);
    refresh();
    return { ok: true, message: "Toegevoegd.", data: { id: a.id } };
  });
}

export async function updateAssetAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.bewerken");
    const parsed = assetSchema.safeParse(input);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await updateAsset(actor, id, parsed.data);
    refresh();
    return { ok: true, message: "Opgeslagen." };
  });
}

export async function deleteAssetAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.verwijderen");
    await deleteAsset(actor, id);
    refresh();
    return { ok: true, message: "Naar de prullenbak verplaatst." };
  });
}

export async function setAssetStatusAction(id: string, status: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.bewerken");
    if (status !== "ACTIVE" && status !== "CANCELLED" && status !== "ENDED") throw new UserFacingError("Ongeldige status.");
    await setAssetStatus(actor, id, status);
    refresh();
    return { ok: true, message: status === "CANCELLED" ? "Opgezegd." : status === "ENDED" ? "Beëindigd." : "Weer actief." };
  });
}

export async function recordRenewalAction(id: string, expected: string, invoice: boolean): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.bewerken");
    const r = await recordRenewal(actor, id, String(expected), !!invoice);
    refresh();
    return { ok: true, message: `Verlengd tot ${formatDate(r.next)}.${r.invoice ? ` Facturatieverzoek ${r.invoice} voorbereid.` : ""}` };
  });
}

export async function runCheckAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.bewerken");
    const r = await runCheck(actor, id);
    refresh();
    return { ok: true, message: r.state === "ok" ? "Controle uitgevoerd: in orde." : `Controle uitgevoerd: ${r.error ?? "SSL-certificaat verloopt binnenkort"}.` };
  });
}

export async function importHostingAction(text: string): Promise<ActionResult<{ created: number; errors: { line: number; message: string }[]; unknown: string[]; costIgnored: boolean }>> {
  return guard(async () => {
    const actor = await requireActionPermission("hosting.aanmaken");
    if (typeof text !== "string" || !text.trim()) throw new UserFacingError("Het bestand is leeg.");
    if (text.length > 2_000_000) throw new UserFacingError("Het bestand is te groot (max. 2 MB).");
    const r = await importHostingCsv(actor, text);
    refresh();
    return { ok: true, message: `${r.created} ${r.created === 1 ? "post" : "posten"} geïmporteerd${r.errors.length ? `, ${r.errors.length} overgeslagen` : ""}.`, data: r };
  });
}
