"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { formatDateLong } from "@/lib/format";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { todayAmsterdam } from "@/lib/tasks";
import {
  ContractFieldError, activateContract, contractFromQuote, contractSchema, createContract, endContract, fileSchema, finishContractUpload, findContractFor,
  giveNotice, noticeSchema, partsSchema, removeContractFile, renewContract, runContract, saveContract, softDeleteContract, startContractUpload, withdrawNotice,
} from "@/server/contracts";

const fieldErr = (e: unknown) => {
  if (e instanceof ContractFieldError) return { ok: false as const, message: e.message, fieldErrors: { [e.field]: e.message } };
  throw e;
};
const refresh = () => { revalidatePath("/sales/contracten", "layout"); revalidatePath("/klanten", "layout"); };
const invalid = { ok: false as const, message: "Controleer de gemarkeerde velden." };

export async function createContractAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  let id = "";
  const r = await guard(async () => {
    const actor = await requireActionPermission("contracten.aanmaken");
    const parsed = contractSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    try { id = (await createContract(actor, parsed.data)).id; } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: "Contract aangemaakt." };
  });
  if (r.ok && id) redirect(`/sales/contracten/${id}`);
  return r;
}

export async function saveContractAction(id: string, header: Record<string, string>, parts: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    const h = contractSchema.safeParse(header);
    if (!h.success) return { ...invalid, fieldErrors: zodFieldErrors(h.error) };
    const p = partsSchema.safeParse(parts);
    if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Controleer de onderdelen.", fieldErrors: { parts: p.error.issues[0]?.message ?? "Controleer de onderdelen" } };
    try { await saveContract(actor, id, h.data, p.data); } catch (e) { return fieldErr(e); }
    refresh();
    return { ok: true, message: "Contract opgeslagen." };
  });
}

const summary = (r: { tasks: number; invoices: number; signals: number; renewed: number; ended: number }) => {
  const parts = [r.tasks && `${r.tasks} taak/taken`, r.invoices && `${r.invoices} facturatieverzoek`, r.signals && "verlengingstaak", r.renewed && "verlengd", r.ended && "beëindigd"].filter(Boolean);
  return parts.length ? `Automatisch: ${parts.join(", ")}.` : "Niets nieuws voor deze periode.";
};

export async function activateContractAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    const r = await activateContract(actor, id);
    refresh();
    return { ok: true, message: `Contract gestart. ${summary(r)}` };
  });
}

export async function runContractAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    await findContractFor(actor, id, "contracten.bewerken");
    const r = await runContract(id, todayAmsterdam(), actor);
    refresh();
    return { ok: true, message: summary(r) };
  });
}

export async function noticeAction(id: string, v: Record<string, string>): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    const parsed = noticeSchema.safeParse(v);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    const end = await giveNotice(actor, id, parsed.data);
    refresh();
    return { ok: true, message: `Opzegging vastgelegd. Het contract loopt tot en met ${formatDateLong(end)}.` };
  });
}

export async function withdrawNoticeAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("contracten.bewerken"); await withdrawNotice(actor, id); refresh(); return { ok: true, message: "Opzegging ingetrokken." }; });
}

export async function renewContractAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    const next = await renewContract(actor, id);
    refresh();
    return { ok: true, message: `Verlengd tot en met ${formatDateLong(next)}.` };
  });
}

export async function endContractAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("contracten.bewerken"); await endContract(actor, id); refresh(); return { ok: true, message: "Contract beëindigd." }; });
}

export async function deleteContractAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("contracten.verwijderen"); await softDeleteContract(actor, id); refresh(); return { ok: true, message: "Contract naar de prullenbak verplaatst." }; });
}

export async function contractFromQuoteAction(quoteId: string): Promise<ActionResult<{ contractId: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.aanmaken");
    const r = await contractFromQuote(actor, quoteId);
    refresh(); revalidatePath("/sales/offertes", "layout");
    return { ok: true, message: r.created ? "Contract (concept) aangemaakt vanuit de offerte." : "Er bestaat al een contract voor deze offerte.", data: { contractId: r.contract.id } };
  });
}

export async function startUploadAction(contractId: string, file: { name: string; size: number; type: string }): Promise<ActionResult<{ fileId: string; url: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("contracten.bewerken");
    const f = fileSchema.safeParse(file);
    if (!f.success) return { ok: false, message: f.error.issues[0]?.message ?? "Ongeldig bestand." };
    return { ok: true, message: "", data: await startContractUpload(actor, contractId, f.data) };
  });
}

export async function finishUploadAction(fileId: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("contracten.bewerken"); await finishContractUpload(actor, fileId); refresh(); return { ok: true, message: "Document toegevoegd." }; });
}

export async function removeFileAction(fileId: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("contracten.bewerken"); await removeContractFile(actor, fileId); refresh(); return { ok: true, message: "Document verwijderd." }; });
}
