"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard, UserFacingError } from "@/server/auth/guard";

const nameSchema = z.object({ name: z.string().trim().min(2, "Vul een naam in").max(60), sortOrder: z.coerce.number().int().min(0).max(999).default(100) });
const refresh = () => { revalidatePath("/organisatie"); revalidatePath("/team"); };
const unique = (e: unknown) => e instanceof Error && "code" in e && (e as { code: string }).code === "P2002";

export async function saveDepartment(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = nameSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const id = String(fd.get("id") ?? "");
    try {
      const d = id ? await db.department.update({ where: { id }, data: parsed.data }) : await db.department.create({ data: parsed.data });
      await writeAudit({ action: id ? "org.department_update" : "org.department_create", entityType: "department", entityId: d.id, actor, summary: `Afdeling ${d.name} ${id ? "gewijzigd" : "toegevoegd"}` });
    } catch (e) {
      if (unique(e)) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { name: "Deze afdeling bestaat al" } };
      throw e;
    }
    refresh();
    return { ok: true, message: id ? "Afdeling opgeslagen." : "Afdeling toegevoegd." };
  });
}

export async function deleteDepartment(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const d = await db.department.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!d) return { ok: false, message: "Deze afdeling bestaat niet meer." };
    await db.department.delete({ where: { id } }); // medewerkers houden hun profiel; afdeling wordt leeg
    await writeAudit({ action: "org.department_delete", entityType: "department", entityId: id, actor, summary: `Afdeling ${d.name} verwijderd (${d._count.users} medewerker(s) zonder afdeling)` });
    refresh();
    return { ok: true, message: "Afdeling verwijderd." };
  });
}

const disciplineSchema = nameSchema.extend({ domain: z.enum(["", "social", "web", "content"]).transform((v) => v || null) });

export async function saveDiscipline(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const parsed = disciplineSchema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    const id = String(fd.get("id") ?? "");
    try {
      let d;
      if (id) d = await db.discipline.update({ where: { id }, data: parsed.data });
      else {
        const base = parsed.data.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "vakgebied";
        let key = base, n = 2;
        while (await db.discipline.findUnique({ where: { key } })) key = `${base}_${n++}`;
        d = await db.discipline.create({ data: { ...parsed.data, key } });
      }
      await writeAudit({ action: id ? "org.discipline_update" : "org.discipline_create", entityType: "discipline", entityId: d.id, actor, summary: `Vakgebied ${d.name} ${id ? "gewijzigd" : "toegevoegd"}` });
    } catch (e) {
      if (unique(e)) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { name: "Dit vakgebied bestaat al" } };
      throw e;
    }
    refresh();
    return { ok: true, message: id ? "Vakgebied opgeslagen." : "Vakgebied toegevoegd." };
  });
}

export async function deleteDiscipline(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("instellingen.bewerken");
    const d = await db.discipline.findUnique({ where: { id }, include: { _count: { select: { users: true, clientWork: true } } } });
    if (!d) return { ok: false, message: "Dit vakgebied bestaat niet meer." };
    if (d._count.users) throw new UserFacingError(`Dit vakgebied is nog aan ${d._count.users} medewerker(s) gekoppeld.`);
    if (d._count.clientWork) throw new UserFacingError(`Dit vakgebied wordt nog gebruikt in ${d._count.clientWork} klantteam(s).`);
    await db.discipline.delete({ where: { id } });
    await writeAudit({ action: "org.discipline_delete", entityType: "discipline", entityId: id, actor, summary: `Vakgebied ${d.name} verwijderd` });
    refresh();
    return { ok: true, message: "Vakgebied verwijderd." };
  });
}
