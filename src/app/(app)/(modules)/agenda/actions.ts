"use server";

import { revalidatePath } from "next/cache";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { FieldError } from "@/server/hours";
import { deleteEvent, eventSchema, saveEvent } from "@/server/calendar";

export async function saveEventAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  return guard(async () => {
    try {
      const actor = await requireUser();
      const parsed = eventSchema.safeParse({ ...Object.fromEntries(fd), allDay: fd.get("allDay") === "on" ? "on" : "", companyWide: fd.get("companyWide") === "on" ? "on" : "" });
      if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
      await saveEvent(actor, String(fd.get("id") ?? "") || null, parsed.data, fd.getAll("attendeeIds").map(String), String(fd.get("ownerId") ?? "") || undefined);
      revalidatePath("/agenda"); revalidatePath("/teamplanning");
      return { ok: true, message: "Agenda bijgewerkt." };
    } catch (e) {
      if (e instanceof FieldError) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { [e.field]: e.message } };
      throw e;
    }
  });
}

export async function deleteEventAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireUser();
    await deleteEvent(actor, id);
    revalidatePath("/agenda"); revalidatePath("/teamplanning");
    return { ok: true, message: "Agenda-item verwijderd." };
  });
}
