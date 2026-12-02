"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { can, requireUser } from "@/server/auth/current-user";
import { guard, UserFacingError } from "@/server/auth/guard";
import { assertCanManageUser } from "@/server/auth/rules";

const MAX_BYTES = 200 * 1024;

/** Controleert op WebP-handtekening (RIFF....WEBP); de browser zet iedere foto om naar WebP 256×256. */
function isWebp(b: Uint8Array) {
  return b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP";
}

async function assertMayEditAvatar(userId: string) {
  const me = await requireUser();
  if (me.id !== userId) {
    if (!can(me, "gebruikers.bewerken")) throw new UserFacingError("Je kunt alleen je eigen foto wijzigen.");
    await assertCanManageUser(me, userId);
  }
  return me;
}

export async function uploadAvatar(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const userId = String(fd.get("userId") ?? "");
    const me = await assertMayEditAvatar(userId);
    const file = fd.get("avatar");
    if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: "Kies een foto." };
    if (file.size > MAX_BYTES) return { ok: false, message: "De foto is te groot." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isWebp(bytes)) return { ok: false, message: "Dit bestand wordt niet herkend als afbeelding." };
    const u = await db.user.update({ where: { id: userId }, data: { avatar: Buffer.from(bytes), avatarUpdatedAt: new Date() } });
    await writeAudit({ action: "user.avatar", entityType: "user", entityId: userId, actor: me, summary: me.id === userId ? "Eigen profielfoto gewijzigd" : `Profielfoto van ${u.name} gewijzigd` });
    revalidatePath("/", "layout");
    return { ok: true, message: "Profielfoto opgeslagen." };
  });
}

export async function removeAvatar(userId: string): Promise<ActionResult> {
  return guard(async () => {
    const me = await assertMayEditAvatar(userId);
    const u = await db.user.update({ where: { id: userId }, data: { avatar: null, avatarUpdatedAt: null } });
    await writeAudit({ action: "user.avatar", entityType: "user", entityId: userId, actor: me, summary: me.id === userId ? "Eigen profielfoto verwijderd" : `Profielfoto van ${u.name} verwijderd` });
    revalidatePath("/", "layout");
    return { ok: true, message: "Profielfoto verwijderd." };
  });
}
