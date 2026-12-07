import { z } from "zod";
import { TOOL_ICON_OPTIONS } from "@/lib/icons";

const optional = (max: number) =>
  z.string().trim().max(max, `Maximaal ${max} tekens`).transform((v) => (v === "" ? null : v));

export const companySettingsSchema = z.object({
  companyName: z.string().trim().min(2, "Vul een bedrijfsnaam in").max(120),
  legalName: optional(160),
  kvkNumber: optional(8).refine((v) => v === null || /^\d{8}$/.test(v), "Een KvK-nummer bestaat uit 8 cijfers"),
  vatNumber: optional(14).refine((v) => v === null || /^NL\d{9}B\d{2}$/i.test(v), "Gebruik het formaat NL123456789B01"),
  email: optional(160).refine((v) => v === null || z.string().email().safeParse(v).success, "Ongeldig e-mailadres"),
  phone: optional(30),
  website: optional(200).refine((v) => v === null || /^https?:\/\/\S+\.\S+/.test(v), "Begin met https://"),
  addressLine: optional(160),
  postalCode: optional(7).refine((v) => v === null || /^\d{4}\s?[A-Za-z]{2}$/.test(v), "Gebruik het formaat 1234 AB"),
  city: optional(80),
  defaultVatRate: z.coerce.number().int().refine((v) => [0, 9, 21].includes(v), "Kies 0, 9 of 21%"),
  defaultWeeklyHours: z.coerce.number().int("Hele uren").min(1, "Minimaal 1 uur").max(60, "Maximaal 60 uur"),
});

/** Externe tools: alleen volledige, beveiligde links (geen http:, javascript: e.d.). */
export const isHttpsUrl = (u: string) => /^https:\/\/[^\s/]+\.[^\s]+$/.test(u);

export const toolSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in").max(60),
  url: z.string().trim().optional(), // gecontroleerd in de actie: verplicht (https) voor externe tools; interne tools houden hun pad
  description: optional(160),
  icon: z.enum(TOOL_ICON_OPTIONS.map((o) => o.key) as [string, ...string[]]),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  category: z.preprocess((v) => v ?? "", optional(40)),
  openMode: z.enum(["NEW_TAB", "EMBED"]).default("NEW_TAB"),
  roleIds: z.array(z.string()).default([]),
  disciplineIds: z.array(z.string()).default([]),
});

/** Standaarden voor offertes (fase 9). */
export const quoteSettingsSchema = z.object({
  iban: optional(34).transform((v) => v?.replace(/\s+/g, "").toUpperCase() ?? null)
    .refine((v) => v === null || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v), "Ongeldig IBAN"),
  quoteValidityDays: z.coerce.number().int("Hele dagen").min(1, "Minimaal 1 dag").max(365, "Maximaal 365 dagen"),
  paymentTermDays: z.coerce.number().int("Hele dagen").min(0, "Minimaal 0 dagen").max(120, "Maximaal 120 dagen"),
  quoteFollowUpDays: z.coerce.number().int("Hele dagen").min(1, "Minimaal 1 dag").max(90, "Maximaal 90 dagen"),
  quoteIntro: optional(3000),
  quoteTerms: optional(10000),
  // Fase 10: contracten en onboarding
  contractReminderDays: z.coerce.number().int("Hele dagen").min(7, "Minimaal 7 dagen").max(365, "Maximaal 365 dagen"),
  onboardingIntro: optional(3000),
});
