"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { isSuperAdminUser } from "@/server/auth/rules";

export async function revokeAnySession(sessionId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("beveiliging.bewerken");
    const s = await db.session.findUnique({ where: { id: sessionId }, include: { user: true } });
    if (!s || s.revokedAt) return { ok: false, message: "Deze sessie bestaat niet meer." };
    if (s.id === actor.sessionId) throw new UserFacingError("Gebruik Uitloggen om je eigen sessie te beëindigen.");
    if (!actor.isSuperAdmin && (await isSuperAdminUser(s.userId))) throw new UserFacingError("Alleen een super admin kan sessies van een super admin beëindigen.");
    await db.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    await writeAudit({ action: "security.session_revoked", entityType: "session", entityId: sessionId, actor, ipAddress: await clientIp(), summary: `Sessie van ${s.user.name} beëindigd` });
    revalidatePath("/beveiliging");
    return { ok: true, message: "Sessie beëindigd." };
  });
}
