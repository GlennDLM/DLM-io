"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { can, requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { assertCanManageUser } from "@/server/auth/rules";
import { createEmployee, FieldError, parseEmployeeForm, prepareCurrentEmployees, sendInvite, updateEmployee } from "@/server/employees";

type LinkData = { id: string; link: string | null; mailSent: boolean };

const withFieldErrors = async <T,>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> => {
  try { return await fn(); } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
    throw e;
  }
};

export async function saveEmployee(_p: ActionResult<LinkData>, fd: FormData): Promise<ActionResult<LinkData>> {
  return guard(() => withFieldErrors(async () => {
    const id = String(fd.get("id") ?? "") || null;
    const parsed = parseEmployeeForm(fd);
    if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
    if (id) {
      const actor = await requireActionPermission("gebruikers.bewerken");
      await assertCanManageUser(actor, id);
      await updateEmployee(actor, id, parsed.data, can(actor, "gebruikers.toewijzen"));
      revalidatePath("/team"); revalidatePath(`/team/${id}`); revalidatePath("/gebruikers");
      return { ok: true, message: "Profiel opgeslagen.", data: { id, link: null, mailSent: false } };
    }
    const actor = await requireActionPermission("gebruikers.aanmaken");
    const invite = fd.get("invite") === "on";
    const { user, link } = await createEmployee(actor, parsed.data, invite);
    revalidatePath("/team"); revalidatePath("/gebruikers");
    return {
      ok: true,
      message: !invite ? `${user.name} is toegevoegd als voorbereid profiel.` : link?.mailSent ? `${user.name} is uitgenodigd per e-mail.` : `${user.name} is toegevoegd. Deel de uitnodigingslink.`,
      data: { id: user.id, link: link?.link ?? null, mailSent: !!link?.mailSent },
    };
  }));
}

export async function inviteEmployee(id: string): Promise<ActionResult<{ link: string; mailSent: boolean }>> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.bewerken");
    await assertCanManageUser(actor, id);
    const r = await sendInvite(actor, id);
    revalidatePath("/team"); revalidatePath(`/team/${id}`); revalidatePath("/gebruikers");
    return { ok: true, message: r.mailSent ? "Uitnodiging verstuurd per e-mail." : "Uitnodigingslink aangemaakt.", data: r };
  });
}

export async function prepareEmployees(): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("gebruikers.aanmaken");
    const { created, skipped } = await prepareCurrentEmployees(actor);
    revalidatePath("/team"); revalidatePath("/gebruikers");
    if (!created.length) return { ok: true, message: `Niets toegevoegd: ${skipped.join(", ") || "alle medewerkers bestaan al"}.` };
    return { ok: true, message: `${created.length} medewerkers voorbereid${skipped.length ? `; overgeslagen: ${skipped.join(", ")}` : ""}.` };
  });
}
