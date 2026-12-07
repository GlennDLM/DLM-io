"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import {
  addItem, addTemplateToOnboarding, createOnboarding, createSchema, headerSchema, itemSchema, regenerateToken, removeItem, reviewItem, reviewSchema,
  saveOnboardingHeader, saveTemplate, setOnboardingStatus, softDeleteOnboarding, templateSchema, updateItem,
} from "@/server/onboarding";

const refresh = () => { revalidatePath("/klanten", "layout"); revalidatePath("/projecten", "layout"); };
const invalid = { ok: false as const, message: "Controleer de gemarkeerde velden." };

export async function createOnboardingAction(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  let id = "";
  const r = await guard(async () => {
    const actor = await requireActionPermission("onboarding.aanmaken");
    const parsed = createSchema.safeParse({ ...Object.fromEntries(fd), templateIds: fd.getAll("templateIds").map(String) });
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    id = (await createOnboarding(actor, parsed.data)).id;
    refresh();
    return { ok: true, message: "Onboarding aangemaakt." };
  });
  if (r.ok && id) redirect(`/klanten/onboarding/${id}`);
  return r;
}

export async function saveHeaderAction(id: string, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("onboarding.bewerken");
    const parsed = headerSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await saveOnboardingHeader(actor, id, parsed.data);
    refresh();
    return { ok: true, message: "Onboarding opgeslagen." };
  });
}

export async function addTemplateAction(id: string, templateId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("onboarding.bewerken");
    const n = await addTemplateToOnboarding(actor, id, templateId);
    refresh();
    return { ok: true, message: n ? `${n} onderdelen toegevoegd.` : "Alle onderdelen van dit template staan er al in." };
  });
}

export async function saveItemAction(onboardingId: string, itemId: string | null, v: unknown): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("onboarding.bewerken");
    const parsed = itemSchema.safeParse(v);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    if (itemId) await updateItem(actor, itemId, parsed.data); else await addItem(actor, onboardingId, parsed.data);
    refresh();
    return { ok: true, message: itemId ? "Onderdeel opgeslagen." : "Onderdeel toegevoegd." };
  });
}

export async function removeItemAction(itemId: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("onboarding.bewerken"); await removeItem(actor, itemId); refresh(); return { ok: true, message: "Onderdeel verwijderd." }; });
}

export async function reviewItemAction(itemId: string, v: { status: string; note?: string }): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("onboarding.bewerken");
    const parsed = reviewSchema.safeParse(v);
    if (!parsed.success) return { ...invalid, fieldErrors: zodFieldErrors(parsed.error) };
    await reviewItem(actor, itemId, parsed.data);
    refresh();
    return { ok: true, message: "Status bijgewerkt." };
  });
}

export async function setStatusAction(id: string, status: "CANCELLED" | "OPEN"): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("onboarding.bewerken");
    await setOnboardingStatus(actor, id, status);
    refresh();
    return { ok: true, message: status === "CANCELLED" ? "Onboarding geannuleerd." : "Onboarding heropend." };
  });
}

export async function regenerateTokenAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("onboarding.bewerken"); await regenerateToken(actor, id); refresh(); return { ok: true, message: "Nieuwe klantlink gemaakt." }; });
}

export async function deleteOnboardingAction(id: string): Promise<ActionResult> {
  return guard(async () => { const actor = await requireActionPermission("onboarding.verwijderen"); await softDeleteOnboarding(actor, id); refresh(); return { ok: true, message: "Onboarding naar de prullenbak verplaatst." }; });
}

export async function saveTemplateAction(id: string | null, v: unknown): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = templateSchema.safeParse(v);
    if (!parsed.success) return { ...invalid, message: parsed.error.issues[0]?.message ?? invalid.message, fieldErrors: zodFieldErrors(parsed.error) };
    const t = await saveTemplate(actor, id, parsed.data);
    revalidatePath("/klanten/onboarding", "layout");
    return { ok: true, message: "Template opgeslagen.", data: { id: t.id } };
  });
}
