import { z } from "zod";

/** Persoonlijke voorkeuren (opgeslagen per gebruiker in users.preferences). */
export const preferencesSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).default("system"),
  scheme: z.enum(["prussian", "raspberry", "dusk", "peach", "linen"]).default("prussian"),
  showPlanned: z.boolean().default(false),
  sidebarCollapsed: z.boolean().default(false),
  dashboard: z.object({ order: z.array(z.string().max(40)).max(30).default([]), hidden: z.array(z.string().max(40)).max(30).default([]) }).optional(),
  /** E-mail per soort melding (fase 5); ontbrekend = standaardwaarde (zie EMAIL_DEFAULTS). */
  notifications: z.object({ email: z.record(z.string().max(40), z.boolean()) }).optional(),
});
export type Preferences = z.infer<typeof preferencesSchema>;
/**
 * Wijziging van een deel van de voorkeuren. Bewust zonder standaardwaarden: Zod 4 vult defaults
 * ook binnen .partial() in, waardoor een wijziging van één veld de andere velden zou resetten.
 */
export const preferencesPatchSchema = z.object({
  theme: z.enum(["system", "light", "dark"]),
  scheme: z.enum(["prussian", "raspberry", "dusk", "peach", "linen"]),
  showPlanned: z.boolean(),
  sidebarCollapsed: z.boolean(),
  dashboard: z.object({ order: z.array(z.string().max(40)).max(30), hidden: z.array(z.string().max(40)).max(30) }),
}).partial();

export function readPreferences(raw: unknown): Preferences {
  const r = preferencesSchema.safeParse(raw ?? {});
  return r.success ? r.data : preferencesSchema.parse({});
}

export const THEME_COOKIE = "dlm-theme";
export const SCHEME_COOKIE = "dlm-scheme";
