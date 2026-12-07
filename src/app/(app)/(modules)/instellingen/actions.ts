"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { diff, writeAudit } from "@/lib/audit";
import { type ActionResult, zodFieldErrors } from "@/lib/action-result";
import { companySettingsSchema, isHttpsUrl, quoteSettingsSchema, toolSchema } from "./schema";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";

// Iedere actie controleert server-side de rechten van de ingelogde gebruiker.

const SETTINGS_KEYS = ["companyName", "legalName", "kvkNumber", "vatNumber", "email", "phone", "website", "addressLine", "postalCode", "city", "defaultVatRate", "defaultWeeklyHours"] as const;

export async function updateCompanySettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
  const user = await requireActionPermission("instellingen.bewerken");
  const parsed = companySettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const data = { ...parsed.data, vatNumber: parsed.data.vatNumber?.toUpperCase() ?? null, postalCode: parsed.data.postalCode?.toUpperCase().replace(/^(\d{4})\s?/, "$1 ") ?? null };

  try {
    await db.$transaction(async (tx) => {
      const before = await tx.companySettings.findUnique({ where: { id: "default" } });
      await tx.companySettings.upsert({ where: { id: "default" }, update: data, create: { id: "default", ...data } });
      const changes = diff(before as Record<string, unknown> | null, data, [...SETTINGS_KEYS]);
      if (Object.keys(changes).length) {
        await writeAudit({ action: "settings.update", entityType: "company_settings", entityId: "default", summary: `Bedrijfsgegevens gewijzigd (${Object.keys(changes).length} velden)`, changes, actor: user }, tx);
      }
    });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Opslaan is mislukt. Probeer het opnieuw." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Bedrijfsgegevens opgeslagen." };
  });
}

const QUOTE_KEYS = ["iban", "quoteValidityDays", "paymentTermDays", "quoteFollowUpDays", "quoteIntro", "quoteTerms", "contractReminderDays", "onboardingIntro"] as const;

/** Offertestandaarden: IBAN, geldigheid, betaaltermijn, opvolging, standaardtekst en voorwaarden. */
export async function updateQuoteSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
  const user = await requireActionPermission("instellingen.bewerken");
  const parsed = quoteSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const data = parsed.data;
  await db.$transaction(async (tx) => {
    const before = await tx.companySettings.findUnique({ where: { id: "default" } });
    await tx.companySettings.upsert({ where: { id: "default" }, update: data, create: { id: "default", companyName: "De Leo Media", ...data } });
    const changes = diff(before as Record<string, unknown> | null, data, [...QUOTE_KEYS]);
    if (Object.keys(changes).length) {
      await writeAudit({ action: "settings.update", entityType: "company_settings", entityId: "default", summary: `Offerte- en contractstandaarden gewijzigd (${Object.keys(changes).length} velden)`, changes, actor: user }, tx);
    }
  });
  revalidatePath("/instellingen");
  return { ok: true, message: "Standaarden opgeslagen." };
  });
}

export async function saveTool(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
  const id = (formData.get("id") as string) || null;
  const user = await requireActionPermission(id ? "tools.bewerken" : "tools.aanmaken");
  const parsed = toolSchema.safeParse({ ...Object.fromEntries(formData), roleIds: formData.getAll("roleIds").map(String), disciplineIds: formData.getAll("disciplineIds").map(String) });
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const existing = id ? await db.externalTool.findFirst({ where: { id, deletedAt: null } }) : null;
  const internal = existing?.kind === "INTERNAL";
  const url = internal ? existing!.url : (parsed.data.url ?? "").trim();
  if (!internal && !isHttpsUrl(url)) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: { url: "Vul een volledige, beveiligde link in (https://…)" } };
  const [roleCount, discCount] = await Promise.all([
    db.role.count({ where: { id: { in: parsed.data.roleIds } } }), db.discipline.count({ where: { id: { in: parsed.data.disciplineIds } } }),
  ]);
  if (roleCount !== parsed.data.roleIds.length || discCount !== parsed.data.disciplineIds.length) return { ok: false, message: "Een gekozen rol of vakgebied bestaat niet (meer)." };
  // Interne tools draaien altijd in de Workspace
  const data = { ...parsed.data, url, openMode: internal ? ("EMBED" as const) : parsed.data.openMode };

  try {
    await db.$transaction(async (tx) => {
      if (id) {
        const before = await tx.externalTool.findFirst({ where: { id, deletedAt: null } });
        if (!before) throw new Error("NOT_FOUND");
        await tx.externalTool.update({ where: { id }, data });
        await writeAudit({ action: "tool.update", entityType: "external_tool", entityId: id, summary: `Tool “${data.name}” gewijzigd`,
          changes: diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>, ["name", "url", "description", "icon", "sortOrder", "isActive", "category", "openMode"]), actor: user }, tx);
      } else {
        const created = await tx.externalTool.create({ data });
        await writeAudit({ action: "tool.create", entityType: "external_tool", entityId: created.id, summary: `Tool “${data.name}” toegevoegd`, actor: user }, tx);
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, message: "Deze tool bestaat niet meer." };
    console.error(e);
    return { ok: false, message: "Opslaan is mislukt. Probeer het opnieuw." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Tool bijgewerkt." : "Tool toegevoegd." };
  });
}

/** Zachte verwijdering: de rij blijft bewaard (deleted_at) en kan worden hersteld. */
export async function removeTool(id: string): Promise<ActionResult> {
  return guard(async () => {
  const user = await requireActionPermission("tools.verwijderen");
  try {
    const tool = await db.externalTool.findFirst({ where: { id, deletedAt: null } });
    if (!tool) return { ok: false, message: "Deze tool bestaat niet meer." };
    await db.$transaction(async (tx) => {
      await tx.externalTool.update({ where: { id }, data: { deletedAt: new Date() } });
      await writeAudit({ action: "tool.delete", entityType: "external_tool", entityId: id, summary: `Tool “${tool.name}” verwijderd (herstelbaar)`, actor: user }, tx);
    });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Verwijderen is mislukt." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Tool verwijderd." };
  });
}
