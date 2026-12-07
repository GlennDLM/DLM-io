/**
 * Contracten en abonnementen: vaste lijsten en rekenlogica (puur, zonder database).
 * Datums zijn kalenderdagen (YYYY-MM-DD, als Date om 00:00 UTC), periodes zijn maanden ("2026-12").
 */
import type { Interval } from "@/lib/sales";

export type ContractStatusKey = "DRAFT" | "ACTIVE" | "NOTICE_GIVEN" | "ENDED";
export const CONTRACT_STATUS: Record<ContractStatusKey, { label: string; tone: "neutral" | "accent" | "success" | "warning" | "danger" }> = {
  DRAFT: { label: "Concept", tone: "neutral" },
  ACTIVE: { label: "Lopend", tone: "success" },
  NOTICE_GIVEN: { label: "Opgezegd", tone: "warning" },
  ENDED: { label: "Beëindigd", tone: "neutral" },
};

export const contractCode = (n: number) => `C-${String(n).padStart(4, "0")}`;

const DAY = 86_400_000;
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export const dateOnly = (s: string) => new Date(`${s}T00:00:00Z`);

/** Maanden optellen; valt de dag buiten de maand, dan de laatste dag (31 jan + 1 maand = 28/29 feb). */
export function addMonths(d: Date, months: number): Date {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + months, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last)));
}
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);

export const periodOf = (d: Date) => d.toISOString().slice(0, 7);
export const periodStart = (p: string) => dateOnly(`${p}-01`);
export const periodEnd = (p: string) => new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)), 0));
const monthIndex = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
export const PERIOD_LABEL = (p: string) => new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(periodStart(p));

export type ContractTerms = {
  startDate: Date; endDate: Date | null; noticeMonths: number; autoRenew: boolean; renewalMonths: number | null;
  noticeEffectiveAt?: Date | null;
};

/** Uiterste datum om op te zeggen vóór de (huidige) einddatum. Bij onbepaalde tijd: geen. */
export function noticeDeadline(c: ContractTerms): Date | null {
  return c.endDate ? addMonths(c.endDate, -c.noticeMonths) : null;
}

/**
 * Wanneer eindigt het contract als er op `noticeDate` wordt opgezegd?
 * - onbepaalde tijd: opzegdatum + opzegtermijn;
 * - bepaalde tijd met stilzwijgende verlenging: de eerste einddatum waarvoor de opzegtermijn nog haalbaar is;
 * - bepaalde tijd zonder verlenging: de einddatum.
 */
export function noticeEffective(c: ContractTerms, noticeDate: Date): Date {
  if (!c.endDate) return addMonths(noticeDate, c.noticeMonths);
  if (!c.autoRenew) return c.endDate;
  let end = c.endDate;
  const step = c.renewalMonths || 12;
  while (addMonths(end, -c.noticeMonths) < noticeDate) end = addMonths(end, step);
  return end;
}

/** Loopt het contract (een deel van) deze maand? */
export function activeInPeriod(c: ContractTerms, period: string): boolean {
  const ps = periodStart(period), pe = periodEnd(period);
  if (c.startDate > pe) return false;
  if (c.endDate && c.endDate < ps) return false;
  if (c.noticeEffectiveAt && c.noticeEffectiveAt < ps) return false;
  return true;
}

/** Valt er in deze maand een termijn voor deze frequentie (gerekend vanaf de startmaand)? */
export function dueInPeriod(interval: Interval, startDate: Date, period: string): boolean {
  const diff = monthIndex(periodStart(period)) - monthIndex(startDate);
  if (diff < 0) return false;
  if (interval === "ONCE") return diff === 0;
  if (interval === "MONTHLY") return true;
  if (interval === "QUARTERLY") return diff % 3 === 0;
  return diff % 12 === 0;
}

/** Deadline binnen een maand op een vaste dag (afgekapt op de laatste dag van de maand). */
export function dayInPeriod(period: string, day: number): Date {
  const last = periodEnd(period).getUTCDate();
  return dateOnly(`${period}-${String(Math.min(Math.max(1, day), last)).padStart(2, "0")}`);
}

/** Signaleren: een opzeg- of einddatum binnen `reminderDays` dagen. */
export function contractSignal(c: ContractTerms & { status: ContractStatusKey }, today: Date, reminderDays: number):
  { kind: "notice" | "end"; date: Date; days: number } | null {
  if (c.status !== "ACTIVE" || !c.endDate) return null;
  const date = c.autoRenew ? noticeDeadline(c)! : c.endDate;
  const days = daysBetween(today, date);
  return days <= reminderDays ? { kind: c.autoRenew ? "notice" : "end", date, days } : null;
}

/** Uren als getal (bijv. Decimal uit de database) naar minuten. */
export const hoursToMinutes = (h: number | null | undefined) => (h ? Math.round(h * 60) : 0);

/** Gebruik van inbegrepen uren: overschrijding en de meerwerkwaarde tegen het meerwerktarief. */
export function hoursUsage(usedMinutes: number, includedMinutes: number, extraRateCents: number | null) {
  const overMinutes = Math.max(0, usedMinutes - includedMinutes);
  return {
    usedMinutes, includedMinutes, overMinutes,
    remainingMinutes: Math.max(0, includedMinutes - usedMinutes),
    percent: includedMinutes ? Math.round((usedMinutes / includedMinutes) * 100) : 0,
    overCents: extraRateCents ? Math.round((overMinutes / 60) * extraRateCents) : null,
  };
}
