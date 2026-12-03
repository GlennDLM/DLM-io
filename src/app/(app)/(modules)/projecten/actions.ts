"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { formatProjectNumber, type DeliverableStatusKey } from "@/lib/projects";
import { requireActionPermission, requireUser } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  FieldError, createProject, deleteDeliverable, deleteMilestone, deletePhase, deleteTemplate, movePhase, parseDeliverable, projectSchema,
  removeProjectMember, saveDeliverable, saveMilestone, savePhase, saveProjectMember, saveTemplate, setDeliverableStatus, setPhaseStatus,
  softDeleteProject, toggleMilestone, updateProject,
} from "@/server/projects";

async function withFieldErrors<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
}
const refresh = (id?: string) => {
  revalidatePath("/projecten");
  revalidatePath("/taken");
  revalidatePath("/mijn-werk");
  if (id) revalidatePath(`/projecten/${id}`);
};
const day = (v: FormDataEntryValue | null) => { const s = String(v ?? "").trim(); return s ? new Date(`${s}T00:00:00Z`) : null; };

export async function saveProject(_p: ActionResult<{ id: string }>, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const raw = Object.fromEntries(fd) as Record<string, string>;
    const parsed = projectSchema.safeParse({ ...raw, budget: fd.has("budget") ? raw.budget : undefined });
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    if (id) {
      const actor = await requireActionPermission("projecten.bewerken");
      await updateProject(actor, id, parsed.data);
      refresh(id);
      return { ok: true, message: "Project opgeslagen.", data: { id } };
    }
    const actor = await requireActionPermission("projecten.aanmaken");
    const p = await createProject(actor, parsed.data);
    refresh();
    return { ok: true, message: `${formatProjectNumber(p.number)} ${p.name} is aangemaakt.`, data: { id: p.id } };
  }));
}

export async function deleteProject(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.verwijderen");
    const p = await softDeleteProject(actor, id);
    refresh(id); revalidatePath("/prullenbak");
    return { ok: true, message: `${p.name} staat in de prullenbak.` };
  });
}

export async function completePhase(projectId: string, phaseId: string, done: boolean): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await setPhaseStatus(actor, projectId, phaseId, done);
    refresh(projectId);
    return { ok: true, message: done ? "Fase afgerond." : "Fase heropend." };
  });
}

export async function savePhaseAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    const projectId = String(fd.get("projectId") ?? "");
    await savePhase(actor, projectId, { id: String(fd.get("id") ?? "") || null, name: String(fd.get("name") ?? ""), dueDate: day(fd.get("dueDate")) });
    refresh(projectId);
    return { ok: true, message: "Fase opgeslagen." };
  }));
}

export async function removePhase(projectId: string, phaseId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await deletePhase(actor, projectId, phaseId);
    refresh(projectId);
    return { ok: true, message: "Fase verwijderd." };
  });
}

export async function shiftPhase(projectId: string, phaseId: string, dir: -1 | 1): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await movePhase(actor, projectId, phaseId, dir);
    refresh(projectId);
    return { ok: true, message: "" };
  });
}

export async function saveMilestoneAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    const projectId = String(fd.get("projectId") ?? "");
    await saveMilestone(actor, projectId, { id: String(fd.get("id") ?? "") || null, title: String(fd.get("title") ?? ""), dueDate: day(fd.get("dueDate")), phaseId: String(fd.get("phaseId") ?? "") || null });
    refresh(projectId);
    return { ok: true, message: "Mijlpaal opgeslagen." };
  }));
}

export async function toggleMilestoneAction(projectId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await toggleMilestone(actor, projectId, id);
    refresh(projectId);
    return { ok: true, message: "Mijlpaal bijgewerkt." };
  });
}

export async function removeMilestone(projectId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await deleteMilestone(actor, projectId, id);
    refresh(projectId);
    return { ok: true, message: "Mijlpaal verwijderd." };
  });
}

export async function saveDeliverableAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    const projectId = String(fd.get("projectId") ?? "");
    const parsed = parseDeliverable(fd);
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    await saveDeliverable(actor, projectId, String(fd.get("id") ?? "") || null, parsed.data);
    refresh(projectId);
    return { ok: true, message: "Oplevering opgeslagen." };
  }));
}

export async function deliverableStatus(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    const projectId = String(fd.get("projectId") ?? "");
    await setDeliverableStatus(actor, projectId, String(fd.get("id") ?? ""), String(fd.get("status") ?? "") as DeliverableStatusKey, String(fd.get("feedback") ?? ""));
    refresh(projectId);
    return { ok: true, message: "Oplevering bijgewerkt." };
  }));
}

export async function removeDeliverable(projectId: string, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.bewerken");
    await deleteDeliverable(actor, projectId, id);
    refresh(projectId);
    return { ok: true, message: "Oplevering verwijderd." };
  });
}

export async function saveMember(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireActionPermission("projecten.toewijzen");
    const projectId = String(fd.get("projectId") ?? "");
    const userId = String(fd.get("userId") ?? "");
    if (!userId) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { userId: "Kies een medewerker" } };
    const u = await saveProjectMember(actor, projectId, { userId, role: String(fd.get("role") ?? "").trim().slice(0, 60) || null, disciplineIds: fd.getAll("disciplineIds").map(String) });
    refresh(projectId);
    return { ok: true, message: `Team bijgewerkt: ${u.name}.` };
  }));
}

export async function removeMember(projectId: string, userId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("projecten.toewijzen");
    const u = await removeProjectMember(actor, projectId, userId);
    refresh(projectId);
    return { ok: true, message: `${u.name} is uit het team gehaald.` };
  });
}

export async function saveTemplateAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(() => withFieldErrors(async () => {
    const actor = await requireUser();
    const id = String(fd.get("id") ?? "") || null;
    await saveTemplate(actor, id, { name: String(fd.get("name") ?? ""), projectType: String(fd.get("projectType") ?? ""), description: String(fd.get("description") ?? ""), phasesText: String(fd.get("phasesText") ?? ""), isActive: fd.get("isActive") === "on" });
    revalidatePath("/projecten/templates");
    return { ok: true, message: "Template opgeslagen." };
  }));
}

export async function removeTemplate(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireUser();
    await deleteTemplate(actor, id);
    revalidatePath("/projecten/templates");
    return { ok: true, message: "Template verwijderd. Bestaande projecten houden hun fases." };
  });
}
