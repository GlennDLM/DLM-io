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
  /** Transfertool: S3-compatibele opslag (bijv. Cloudflare R2). Zonder: alleen lokaal (ontwikkeling) beschikbaar. */
  S3_ENDPOINT: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().optional().or(z.literal("").transform(() => undefined)),
  S3_ACCESS_KEY_ID: z.string().optional().or(z.literal("").transform(() => undefined)),
  S3_SECRET_ACCESS_KEY: z.string().optional().or(z.literal("").transform(() => undefined)),
  /** Publiek adres voor downloadlinks, bijv. https://transfer.deleomedia.nl (standaard APP_URL). */
  TRANSFER_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  /** Kostenbeheersing transfertool. */
  TRANSFER_MAX_FILE_GB: z.coerce.number().positive().max(5).default(5),
  TRANSFER_MAX_TOTAL_GB: z.coerce.number().positive().default(20),
  TRANSFER_STORAGE_CAP_GB: z.coerce.number().positive().default(200),
  TRANSFER_MAX_DAYS: z.coerce.number().int().positive().max(90).default(30),
  /** Geheim voor geplande taken (Vercel Cron stuurt dit mee als Bearer-token). */
  CRON_SECRET: z.string().min(16).optional().or(z.literal("").transform(() => undefined)),
});

export const env = schema.parse(process.env);
export const isProduction = env.APP_ENV === "production";
