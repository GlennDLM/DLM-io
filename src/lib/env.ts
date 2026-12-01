import { z } from "zod";

/** Centrale validatie van omgevingsvariabelen. Faalt direct bij opstarten als iets ontbreekt. */
const schema = z.object({
  DATABASE_URL: z.string().url(),
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
});

export const env = schema.parse(process.env);
export const isProduction = env.APP_ENV === "production";
