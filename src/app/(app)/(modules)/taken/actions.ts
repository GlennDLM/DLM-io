"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import type { TaskStatusKey } from "@/lib/tasks";
import { TASK_STATUS, formatTaskNumber } from "@/lib/tasks";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  FieldError, addChecklistItem, addDependency, removeDependency, addComment, createTask, deleteChecklistItem, deleteComment, findTaskFor, setTaskStatus, setWatchers,
  softDeleteTask, taskSchema, toggleChecklistItem, updateTask,
} from "@/server/tasks";

async function withFieldErrors<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
}

const refresh = (id?: string, clientId?: string | null) => {
  revalidatePath("/taken");
  revalidatePath("/mijn-werk");
  if (id) revalidatePath(`/taken/${id}`);
  if (clientId) revalidatePath(`/klanten/${clientId}`);
};

export async function saveTask(_p: ActionResult<{ id: string }>, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const parsed = taskSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    if (id) {
      const actor = await requireActionPermission("taken.bewerken");
      await updateTask(actor, id, parsed.data);
      refresh(id, parsed.data.clientId);
      return { ok: true, message: "Taak opgeslagen.", data: { id } };
    }
    const actor = await requireActionPermission("taken.aanmaken");
    const t = await createTask(actor, parsed.data, { watcherIds: fd.getAll("watcherIds").map(String) });
    refresh(parsed.data.parentId ?? undefined, t.clientId);
    return { ok: true, message: `${formatTaskNumber(t.number)} aangemaakt.`, data: { id: t.id } };
  }));
}

/** Snel een taak of subtaak toevoegen met alleen een titel. */
export async function quickAddTask(title: string, opts: { parentId?: string; clientId?: string; status?: TaskStatusKey; projectId?: string; phaseId?: string } = {}): Promise<ActionResult<{ id: string }>> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("taken.aanmaken");
    const parsed = taskSchema.safeParse({ title, description: "", kind: opts.clientId ? "CLIENT" : "INTERNAL", clientId: opts.clientId ?? "", assigneeId: actor.id, parentId: opts.parentId ?? "", projectId: opts.projectId ?? "", phaseId: opts.phaseId ?? "", dueDate: "", estimate: "", status: opts.status });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Ongeldige invoer" };
    const t = await createTask(actor, parsed.data);
    refresh(opts.parentId, t.clientId);
    if (opts.projectId) revalidatePath(`/projecten/${opts.projectId}`);
    return { ok: true, message: opts.parentId ? "Subtaak toegevoegd." : `${formatTaskNumber(t.number)} aangemaakt.`, data: { id: t.id } };
  }));
}

export async function changeStatus(id: string, status: TaskStatusKey, sortOrder?: number): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    const { task, next } = await setTaskStatus(actor, id, status, sortOrder);
    refresh(id, task.clientId);
    if (task.parentId) revalidatePath(`/taken/${task.parentId}`);
    return { ok: true, message: next ? `Afgerond. Volgende herhaling ${formatTaskNumber(next.number)} staat klaar.` : `Status: ${TASK_STATUS[status].label}.` };
  });
}

export async function takeTask(id: string): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    const t = await findTaskFor(actor, id, "taken.bewerken");
    if (t.assigneeId) return { ok: false, message: "Deze taak heeft al een verantwoordelijke." };
    await updateTask(actor, id, {
      title: t.title, description: t.description, priority: t.priority, kind: t.kind, clientId: t.clientId, assigneeId: actor.id,
      dueDate: t.dueDate, estimate: t.estimateMinutes, recurrence: t.recurrence,
    });
    refresh(id, t.clientId);
    return { ok: true, message: "Je hebt de taak opgepakt." };
  }));
}

export async function deleteTask(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.verwijderen");
    const t = await softDeleteTask(actor, id);
    refresh(id, t.clientId);
    if (t.parentId) revalidatePath(`/taken/${t.parentId}`);
    revalidatePath("/prullenbak");
    return { ok: true, message: `${formatTaskNumber(t.number)} staat in de prullenbak.` };
  });
}

export async function saveWatchers(id: string, userIds: string[]): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    await setWatchers(actor, id, userIds);
    refresh(id);
    return { ok: true, message: "Betrokkenen opgeslagen." };
  });
}

export async function addChecklist(id: string, text: string): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    await addChecklistItem(actor, id, text);
    refresh(id);
    return { ok: true, message: "Toegevoegd." };
  }));
}

export async function toggleChecklist(id: string, itemId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    await toggleChecklistItem(actor, id, itemId);
    refresh(id);
    return { ok: true, message: "" };
  });
}

export async function removeChecklist(id: string, itemId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    await deleteChecklistItem(actor, id, itemId);
    refresh(id);
    return { ok: true, message: "Verwijderd." };
  });
}

export async function postComment(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("taken.bekijken");
    const id = String(fd.get("taskId") ?? "");
    const r = await addComment(actor, id, String(fd.get("body") ?? ""));
    refresh(id);
    return { ok: true, message: r.mentioned ? `Reactie geplaatst; ${r.mentioned === 1 ? "1 collega" : `${r.mentioned} collega's`} krijgt een melding.` : "Reactie geplaatst." };
  }));
}

export async function removeComment(id: string, commentId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bekijken");
    await deleteComment(actor, id, commentId);
    refresh(id);
    return { ok: true, message: "Reactie verwijderd." };
  });
}

export async function addTaskDependency(id: string, ref: string): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    const other = await addDependency(actor, id, ref);
    refresh(id);
    return { ok: true, message: `Wacht nu op ${formatTaskNumber(other.number)}.` };
  }));
}

export async function removeTaskDependency(id: string, dependsOnId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("taken.bewerken");
    await removeDependency(actor, id, dependsOnId);
    refresh(id);
    return { ok: true, message: "Afhankelijkheid verwijderd." };
  });
}
