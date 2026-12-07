"use server";

import { UserFacingError } from "@/server/auth/guard";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { answerSchema, deliverItem, finishIntakeUpload, intakeFileSchema, removeIntakeFile, startIntakeUpload } from "@/server/onboarding";
import { revalidatePath } from "next/cache";

async function safe<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try { return await fn(); } catch (e) {
    if (e instanceof UserFacingError) return { ok: false, message: e.message };
    console.error("intake", e);
    return { ok: false, message: "Er ging iets mis. Probeer het opnieuw of neem contact met ons op." };
  }
}

export async function deliverAction(token: string, itemId: string, answer: string): Promise<ActionResult> {
  return safe(async () => {
    const parsed = answerSchema.safeParse({ answer });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Controleer je antwoord.", fieldErrors: zodFieldErrors(parsed.error) };
    await deliverItem(token, itemId, parsed.data.answer);
    revalidatePath(`/i/${token}`);
    return { ok: true, message: "Bedankt! We controleren het zo snel mogelijk." };
  });
}

export async function startIntakeUploadAction(token: string, itemId: string, file: { name: string; size: number; type: string }): Promise<ActionResult<{ fileId: string; url: string }>> {
  return safe(async () => {
    const f = intakeFileSchema.safeParse(file);
    if (!f.success) return { ok: false, message: f.error.issues[0]?.message ?? "Ongeldig bestand." };
    return { ok: true, message: "", data: await startIntakeUpload(token, itemId, f.data) };
  });
}

export async function finishIntakeUploadAction(token: string, fileId: string): Promise<ActionResult> {
  return safe(async () => { await finishIntakeUpload(token, fileId); revalidatePath(`/i/${token}`); return { ok: true, message: "Bestand geüpload." }; });
}

export async function removeIntakeFileAction(token: string, fileId: string): Promise<ActionResult> {
  return safe(async () => { await removeIntakeFile(token, fileId); revalidatePath(`/i/${token}`); return { ok: true, message: "Bestand verwijderd." }; });
}
