"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { POLICY } from "@/server/auth/policy";

export async function restoreTool(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("prullenbak.herstellen");
    const t = await db.externalTool.findFirst({ where: { id, deletedAt: { not: null } } });
    if (!t) return { ok: false, message: "Dit item staat niet (meer) in de prullenbak." };
    await db.externalTool.update({ where: { id }, data: { deletedAt: null } });
    await writeAudit({ action: "tool.restore", entityType: "external_tool", entityId: id, actor, summary: `Tool “${t.name}” hersteld uit de prullenbak` });
    revalidatePath("/", "layout");
    return { ok: true, message: `“${t.name}” is hersteld.` };
  });
}

/** Definitief verwijderen: alleen met apart recht, na de bewaartermijn en met getypte bevestiging. */
export async function purgeTool(id: string, confirmation: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("definitief_verwijderen.verwijderen");
    if (confirmation !== "VERWIJDEREN") throw new UserFacingError("Typ VERWIJDEREN om te bevestigen.");
    const t = await db.externalTool.findFirst({ where: { id, deletedAt: { not: null } } });
    if (!t?.deletedAt) return { ok: false, message: "Dit item staat niet (meer) in de prullenbak." };
    if (Date.now() - t.deletedAt.getTime() < POLICY.trashRetentionDays * 86_400_000) throw new UserFacingError(`Definitief verwijderen kan pas na de bewaartermijn van ${POLICY.trashRetentionDays} dagen.`);
    await db.externalTool.delete({ where: { id } });
    await writeAudit({ action: "security.purged", entityType: "external_tool", entityId: id, actor, ipAddress: await clientIp(), summary: `Tool “${t.name}” definitief verwijderd` });
    revalidatePath("/prullenbak");
    return { ok: true, message: "Definitief verwijderd." };
  });
}
