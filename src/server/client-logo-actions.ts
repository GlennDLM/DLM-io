"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { findClientFor } from "@/server/clients";

const MAX_BYTES = 600 * 1024;
/** PNG-handtekening; de browser zet ieder logo om naar PNG (max. 512 px, transparantie blijft behouden). */
const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

export async function uploadClientLogo(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const c = await findClientFor(actor, String(fd.get("clientId") ?? ""), "klanten.bewerken");
    const file = fd.get("logo");
    if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: "Kies een logo." };
    if (file.size > MAX_BYTES) return { ok: false, message: "Het logo is te groot. Probeer een eenvoudiger bestand." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPng(bytes)) return { ok: false, message: "Dit bestand wordt niet herkend als afbeelding." };
    await db.client.update({ where: { id: c.id }, data: { logo: Buffer.from(bytes), logoUpdatedAt: new Date() } });
    await writeAudit({ action: "client.logo", entityType: "client", entityId: c.id, actor, summary: `Logo van ${c.name} gewijzigd` });
    revalidatePath(`/klanten/${c.id}`);
    return { ok: true, message: "Logo opgeslagen. Het verschijnt op het voorblad van rapportages." };
  });
}

export async function removeClientLogo(clientId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("klanten.bewerken");
    const c = await findClientFor(actor, clientId, "klanten.bewerken");
    await db.client.update({ where: { id: c.id }, data: { logo: null, logoUpdatedAt: null } });
    await writeAudit({ action: "client.logo", entityType: "client", entityId: c.id, actor, summary: `Logo van ${c.name} verwijderd` });
    revalidatePath(`/klanten/${c.id}`);
    return { ok: true, message: "Logo verwijderd." };
  });
}
