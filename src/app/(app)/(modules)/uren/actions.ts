"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { formatHours } from "@/lib/hours";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { FieldError, createTimeEntry, deleteTimeEntry, reviewTimeEntries, startTimer, stopTimer, timeSchema, updateTimeEntry } from "@/server/hours";

async function withFieldErrors<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
}
const refresh = () => { revalidatePath("/", "layout"); };

export async function saveTime(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const parsed = timeSchema.safeParse({ ...Object.fromEntries(fd), billable: fd.get("billable") === "on" ? "on" : "" });
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    if (id) {
      const actor = await requireActionPermission("uren.bewerken");
      await updateTimeEntry(actor, id, parsed.data);
      refresh();
      return { ok: true, message: "Uren bijgewerkt." };
    }
    const actor = await requireActionPermission("uren.aanmaken");
    const e = await createTimeEntry(actor, parsed.data);
    refresh();
    return { ok: true, message: `${formatHours(e.minutes)} uur geboekt.` };
  }));
}

export async function removeTime(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("uren.verwijderen");
    await deleteTimeEntry(actor, id);
    refresh();
    return { ok: true, message: "Registratie verwijderd." };
  });
}

export async function reviewTime(ids: string[], decision: "APPROVED" | "REJECTED", note = ""): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("uren.goedkeuren");
    const n = await reviewTimeEntries(actor, ids, decision, note);
    refresh();
    return { ok: true, message: n ? `${n} ${n === 1 ? "registratie" : "registraties"} ${decision === "APPROVED" ? "goedgekeurd" : "afgekeurd"}.` : "Niets te beoordelen." };
  }));
}

export async function startTimerAction(v: { description?: string; clientId?: string; projectId?: string; taskId?: string } = {}): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("uren.aanmaken");
    const r = await startTimer(actor, { description: v.description?.trim() || null, clientId: v.clientId || null, projectId: v.projectId || null, taskId: v.taskId || null });
    refresh();
    return { ok: true, message: r.saved ? `Vorige timer opgeslagen (${formatHours(r.saved.minutes)} uur). Nieuwe timer loopt.` : "Timer loopt." };
  }));
}

export async function stopTimerAction(save: boolean, description?: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("uren.aanmaken");
    const r = await stopTimer(actor, { save, description: description?.trim() || null });
    refresh();
    return { ok: true, message: r ? `${formatHours(r.minutes)} uur geboekt.` : "Timer gestopt zonder op te slaan." };
  });
}
