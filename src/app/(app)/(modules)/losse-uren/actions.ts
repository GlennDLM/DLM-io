"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { formatHours, formatInvoiceNumber, formatLooseNumber } from "@/lib/hours";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { FieldError } from "@/server/hours";
import {
  createInvoiceRequest, looseSchema, processLoose, processSchema, rateSchema, saveRate, setClientRate, setInvoiceRequestStatus, submitLoose, updateOwnLoose,
} from "@/server/loose-hours";

async function withFieldErrors<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
}
const refresh = () => { revalidatePath("/losse-uren"); revalidatePath("/tarieven"); };

export async function saveLoose(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const parsed = looseSchema.safeParse({ ...Object.fromEntries(fd), priceAgreed: fd.get("priceAgreed") === "on" ? "on" : "" });
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    if (id) {
      const actor = await requireActionPermission("losse_uren.bewerken");
      await updateOwnLoose(actor, id, parsed.data);
      refresh();
      return { ok: true, message: "Losse uren bijgewerkt." };
    }
    const actor = await requireActionPermission("losse_uren.aanmaken");
    const l = await submitLoose(actor, parsed.data);
    refresh();
    return { ok: true, message: `${formatLooseNumber(l.number)} ingediend (${formatHours(l.minutes)} uur). Arshed verwerkt het.` };
  }));
}

export async function processLooseAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("losse_uren.goedkeuren");
    const parsed = processSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    await processLoose(actor, String(fd.get("id") ?? ""), parsed.data);
    refresh();
    return { ok: true, message: "Verwerkt." };
  }));
}

export async function createInvoiceRequestAction(clientId: string, ids: string[], note: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("financien.aanmaken");
    const r = await createInvoiceRequest(actor, clientId, ids, note.trim() || null);
    refresh();
    return { ok: true, message: `${formatInvoiceNumber(r.number)} aangemaakt.` };
  });
}

export async function invoiceStatusAction(id: string, status: "INVOICED" | "PAID" | "CANCELLED"): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("financien.bewerken");
    await setInvoiceRequestStatus(actor, id, status);
    refresh();
    return { ok: true, message: status === "CANCELLED" ? "Geannuleerd; de uren zijn weer te factureren." : "Status bijgewerkt." };
  });
}

export async function saveRateAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("financien.bewerken");
    const parsed = rateSchema.safeParse({ ...Object.fromEntries(fd), isDefault: fd.get("isDefault") === "on" ? "on" : "", isActive: fd.get("isActive") === "on" ? "on" : "" });
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    await saveRate(actor, String(fd.get("id") ?? "") || null, parsed.data);
    refresh();
    return { ok: true, message: "Tarief opgeslagen." };
  }));
}

export async function clientRateAction(clientId: string, rateId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("financien.bewerken");
    await setClientRate(actor, clientId, rateId || null);
    refresh();
    return { ok: true, message: "Klanttarief opgeslagen." };
  });
}
