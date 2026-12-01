"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { companySettingsSchema, toolSchema } from "./schema";

// Vanaf fase 2 begint iedere action met een server-side rechtencontrole
// (bijv. requirePermission("settings.update")). Tot die tijd draait de
// applicatie uitsluitend lokaal/afgeschermd – zie docs/ARCHITECTUUR.md §6.

const SETTINGS_KEYS = ["companyName", "legalName", "kvkNumber", "vatNumber", "email", "phone", "website", "addressLine", "postalCode", "city", "defaultVatRate", "defaultWeeklyHours"] as const;

export async function updateCompanySettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = companySettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const data = { ...parsed.data, vatNumber: parsed.data.vatNumber?.toUpperCase() ?? null, postalCode: parsed.data.postalCode?.toUpperCase().replace(/^(\d{4})\s?/, "$1 ") ?? null };

  try {
    await db.$transaction(async (tx) => {
      const before = await tx.companySettings.findUnique({ where: { id: "default" } });
      await tx.companySettings.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
      const changes = diff(before as Record<string, unknown> | null, data, [...SETTINGS_KEYS]);
      if (Object.keys(changes).length) {
        await writeAudit({ action: "settings.update", entityType: "company_settings", entityId: "default", summary: `Bedrijfsgegevens gewijzigd (${Object.keys(changes).length} velden)`, changes }, tx);
      }
    });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Opslaan is mislukt. Probeer het opnieuw." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Bedrijfsgegevens opgeslagen." };
}

export async function saveTool(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = (formData.get("id") as string) || null;
  const parsed = toolSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const data = parsed.data;

  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.externalTool.findFirst({ where: { id, deletedAt: null } });
        if (!before) throw new Error("NOT_FOUND");
        await tx.externalTool.update({ where: { id }, data });
        await writeAudit({ action: "tool.update", entityType: "external_tool", entityId: id, summary: `Tool “${data.name}” gewijzigd`,
          changes: diff(before as unknown as Record<string, unknown>, data, ["name", "url", "description", "icon", "sortOrder", "isActive"]) }, tx);
      } else {
        const created = await tx.externalTool.create({ data });
        await writeAudit({ action: "tool.create", entityType: "external_tool", entityId: created.id, summary: `Tool “${data.name}” toegevoegd` }, tx);
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, message: "Deze tool bestaat niet meer." };
    console.error(e);
    return { ok: false, message: "Opslaan is mislukt. Probeer het opnieuw." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Tool bijgewerkt." : "Tool toegevoegd." };
}

/** Zachte verwijdering: de rij blijft bewaard (deleted_at) en kan worden hersteld. */
export async function removeTool(id: string): Promise<ActionResult> {
  try {
    const tool = await db.externalTool.findFirst({ where: { id, deletedAt: null } });
    if (!tool) return { ok: false, message: "Deze tool bestaat niet meer." };
    await db.$transaction(async (tx) => {
      await tx.externalTool.update({ where: { id }, data: { deletedAt: new Date() } });
      await writeAudit({ action: "tool.delete", entityType: "external_tool", entityId: id, summary: `Tool “${tool.name}” verwijderd (herstelbaar)` }, tx);
    });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Verwijderen is mislukt." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Tool verwijderd." };
}
