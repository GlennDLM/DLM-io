"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { FieldError } from "@/server/hours";
import { createTransferDraft, deleteTransfers, finalizeTransfer, revokeTransfer, transferSchema } from "@/server/transfers";

export async function createTransferAction(input: unknown): Promise<ActionResult<{ id: string; uploads: { fileId: string; url: string; name: string }[] }>> {
  return guard(async () => {
    const actor = await requireActionPermission("transfers.aanmaken");
    const parsed = transferSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    try {
      const data = await createTransferDraft(actor, parsed.data);
      return { ok: true, message: "", data };
    } catch (e) {
      if (e instanceof FieldError) return { ok: false, message: e.message, fieldErrors: { [e.field]: e.message } };
      throw e;
    }
  });
}

export async function finalizeTransferAction(id: string): Promise<ActionResult<{ link: string; mailed: number }>> {
  return guard(async () => {
    const actor = await requireActionPermission("transfers.aanmaken");
    const data = await finalizeTransfer(actor, id);
    revalidatePath("/tools/transfer");
    return { ok: true, message: data.mailed ? `Transfer verstuurd en gemaild aan ${data.mailed} ontvanger(s).` : "Transfer klaar. Kopieer de link om te delen.", data };
  });
}

export async function revokeTransferAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("transfers.verwijderen");
    await revokeTransfer(actor, id);
    revalidatePath("/tools/transfer");
    return { ok: true, message: "Transfer ingetrokken. De link werkt niet meer en de bestanden zijn verwijderd." };
  });
}

/** Eén transfer (id) of alle ingetrokken en verlopen transfers (geen id) naar de prullenbak. */
export async function deleteTransfersAction(id?: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("transfers.verwijderen");
    const n = await deleteTransfers(actor, id ? [id] : undefined);
    revalidatePath("/tools/transfer");
    if (!n) return { ok: true, message: "Er waren geen ingetrokken of verlopen transfers om te verwijderen." };
    return { ok: true, message: n === 1 ? "Transfer verwijderd. Je vindt hem nog in de prullenbak." : `${n} transfers verwijderd. Je vindt ze nog in de prullenbak.` };
  });
}
