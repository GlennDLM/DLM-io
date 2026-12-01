"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { can, requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { exceedingPermissions, isKnownPermission, PERMISSION_MODULES, SCOPE_RANK, SUPER_ADMIN_KEY, type Scope } from "@/lib/permissions";

/** Leest de matrix uit het formulier: checkbox "p:<module>.<actie>", select "s:<module>". */
function readMatrix(fd: FormData) {
  const out: { permission: string; scope: string }[] = [];
  for (const m of PERMISSION_MODULES) {
    const scopeRaw = String(fd.get(`s:${m.key}`) ?? "alles");
    const scope = m.scoped && scopeRaw in SCOPE_RANK ? (scopeRaw as Scope) : "alles";
    for (const a of m.actions) if (fd.get(`p:${m.key}.${a}`) === "on") out.push({ permission: `${m.key}.${a}`, scope });
  }
  return out.filter((x) => isKnownPermission(x.permission));
}

export async function saveRole(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rollen.bewerken");
    const role = await db.role.findUnique({ where: { id: String(fd.get("roleId")) }, include: { permissions: true } });
    if (!role) return { ok: false, message: "Deze rol bestaat niet meer." };
    if (role.key === SUPER_ADMIN_KEY) throw new UserFacingError("De rol super admin heeft altijd volledige toegang en is niet aan te passen.");
    if (role.isSystem && !actor.isSuperAdmin) throw new UserFacingError("Alleen een super admin kan standaardrollen aanpassen.");

    const parsed = z.object({ name: z.string().trim().min(2, "Vul een naam in").max(60), description: z.string().trim().max(300) }).safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const wanted = readMatrix(fd);
    const over = exceedingPermissions(actor.perms, wanted);
    if (over.length) throw new UserFacingError("Je kunt geen rechten toekennen die je zelf niet hebt.");

    const canSecurity = can(actor, "beveiliging.bewerken");
    const requiresTwoFactor = canSecurity ? fd.get("requiresTwoFactor") === "on" : role.requiresTwoFactor;
    const before = new Map(role.permissions.map((p) => [p.permission, p.scope]));
    const after = new Map(wanted.map((p) => [p.permission, p.scope]));
    const added = [...after.keys()].filter((k) => !before.has(k));
    const removed = [...before.keys()].filter((k) => !after.has(k));
    const rescoped = [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k));

    await db.$transaction(async (tx) => {
      await tx.role.update({ where: { id: role.id }, data: { name: parsed.data.name, description: parsed.data.description || null, requiresTwoFactor } });
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (wanted.length) await tx.rolePermission.createMany({ data: wanted.map((w) => ({ roleId: role.id, ...w })) });
      await writeAudit({
        action: "security.role_updated", entityType: "role", entityId: role.id, actor, ipAddress: await clientIp(),
        summary: `Rol ${parsed.data.name} bijgewerkt (+${added.length} / −${removed.length} rechten${rescoped.length ? `, ${rescoped.length} ander bereik` : ""})`,
        changes: {
          ...(added.length ? { toegevoegd: { van: null, naar: added.join(", ") } } : {}),
          ...(removed.length ? { verwijderd: { van: removed.join(", "), naar: null } } : {}),
          ...(role.requiresTwoFactor !== requiresTwoFactor ? { tweestapsverificatieVerplicht: { van: role.requiresTwoFactor, naar: requiresTwoFactor } } : {}),
          ...(role.name !== parsed.data.name ? { naam: { van: role.name, naar: parsed.data.name } } : {}),
        },
      }, tx);
    });
    revalidatePath("/rollen");
    return { ok: true, message: "Rol opgeslagen." };
  });
}

export async function createRole(_p: ActionResult<{ key: string }>, fd: FormData): Promise<ActionResult<{ key: string }>> {
  return guard(async () => {
    const actor = await requireActionPermission("rollen.aanmaken");
    const parsed = z.object({
      name: z.string().trim().min(2, "Vul een naam in").max(60),
      copyFrom: z.string().optional(),
      isAdditional: z.preprocess((v) => v === "on", z.boolean()),
    }).safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const base = parsed.data.copyFrom ? await db.role.findUnique({ where: { id: parsed.data.copyFrom }, include: { permissions: true } }) : null;
    if (base?.key === SUPER_ADMIN_KEY) throw new UserFacingError("Een kopie van super admin is niet mogelijk.");
    const perms = base?.permissions.map((p) => ({ permission: p.permission, scope: p.scope })) ?? [];
    if (exceedingPermissions(actor.perms, perms).length) throw new UserFacingError("Je kunt geen rol kopiëren met rechten die je zelf niet hebt.");
    const slug = parsed.data.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "rol";
    let key = slug, n = 2;
    while (await db.role.findUnique({ where: { key } })) key = `${slug}_${n++}`;
    const role = await db.role.create({
      data: { key, name: parsed.data.name, isAdditional: parsed.data.isAdditional, isSystem: false, sortOrder: 200, permissions: { create: perms } },
    });
    await writeAudit({ action: "security.role_created", entityType: "role", entityId: role.id, actor, ipAddress: await clientIp(), summary: `Rol ${role.name} aangemaakt${base ? ` (kopie van ${base.name})` : ""}` });
    revalidatePath("/rollen");
    return { ok: true, message: "Rol aangemaakt.", data: { key } };
  });
}

export async function deleteRole(roleId: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("rollen.verwijderen");
    const role = await db.role.findUnique({ where: { id: roleId }, include: { _count: { select: { users: true } } } });
    if (!role) return { ok: false, message: "Deze rol bestaat niet meer." };
    if (role.isSystem) throw new UserFacingError("Standaardrollen kunnen niet worden verwijderd.");
    if (role._count.users > 0) throw new UserFacingError(`Deze rol is nog aan ${role._count.users} gebruiker(s) toegekend.`);
    await db.role.delete({ where: { id: roleId } });
    await writeAudit({ action: "security.role_deleted", entityType: "role", entityId: roleId, actor, ipAddress: await clientIp(), summary: `Rol ${role.name} verwijderd` });
    revalidatePath("/rollen");
    return { ok: true, message: "Rol verwijderd." };
  });
}
