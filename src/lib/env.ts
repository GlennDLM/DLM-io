import { z } from "zod";

/** Centrale validatie van omgevingsvariabelen. Faalt direct bij opstarten als iets ontbreekt. */
const schema = z.object({
  DATABASE_URL: z.string().url(),
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  /** Geheim voor versleuteling van 2FA-sleutels (min. 32 tekens). Nooit wijzigen na gebruik. */
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET moet minimaal 32 tekens zijn"),
  /** Eenmalige code om online de eerste super admin aan te maken (/setup). */
  SETUP_TOKEN: z.string().min(16).optional().or(z.literal("").transform(() => undefined)),
  /** Optioneel: e-mail versturen via Resend. Zonder: links worden in de interface getoond. */
  RESEND_API_KEY: z.string().optional().or(z.literal("").transform(() => undefined)),
  MAIL_FROM: z.string().optional().or(z.literal("").transform(() => undefined)),
});

export const env = schema.parse(process.env);
export const isProduction = env.APP_ENV === "production";
