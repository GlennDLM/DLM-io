import { z } from "zod";

/** Beveiligingsbeleid – centraal vastgelegd (zie docs/fases/FASE-02.md). */
export const POLICY = {
  maxFailedLogins: 5,
  lockMinutes: 15,
  sessionIdleDays: 7,       // sessie verloopt na 7 dagen inactiviteit
  sessionMaxDays: 30,       // en uiterlijk na 30 dagen
  mfaChallengeMinutes: 10,  // tijd om de 2FA-code in te vullen
  inviteDays: 7,
  resetHours: 2,
  passwordMinLength: 12,
  trashRetentionDays: 30,   // definitief verwijderen pas na deze bewaartermijn
} as const;

const COMMON = ["wachtwoord", "password", "welkom", "deleomedia", "qwerty", "123456", "abcdef"];

export const passwordSchema = z
  .string()
  .min(POLICY.passwordMinLength, `Minimaal ${POLICY.passwordMinLength} tekens`)
  .max(128, "Maximaal 128 tekens")
  .refine((v) => !COMMON.some((c) => v.toLowerCase().includes(c) && v.length < c.length + 6), "Kies een minder voorspelbaar wachtwoord");

export const emailSchema = z.string().trim().toLowerCase().email("Ongeldig e-mailadres").max(160);

/** Is de toegang (tijdelijk account) op dit moment geldig? */
export function accessWindowOpen(u: { accessStartsAt: Date | null; accessEndsAt: Date | null }, now = new Date()) {
  if (u.accessStartsAt && now < u.accessStartsAt) return false;
  if (u.accessEndsAt && now > u.accessEndsAt) return false;
  return true;
}

export const isLocked = (u: { lockedUntil: Date | null }, now = new Date()) => !!u.lockedUntil && u.lockedUntil > now;
