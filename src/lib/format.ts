/**
 * Nederlandse opmaak voor de hele applicatie.
 * Tijdzone is altijd Europe/Amsterdam, ongeacht waar de server draait.
 * Bedragen worden opgeslagen in eurocenten (integer), exclusief btw.
 */
export const LOCALE = "nl-NL";
export const TIME_ZONE = "Europe/Amsterdam";

const currency = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" });
const currencyRounded = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const dateFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" });
const dateLongFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, day: "numeric", month: "long", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const numberFmt = new Intl.NumberFormat(LOCALE);

/** 124950 → "€ 1.249,50" */
export function formatCents(cents: number, opts: { rounded?: boolean } = {}): string {
  return (opts.rounded ? currencyRounded : currency).format(cents / 100);
}

/** "1.249,50" of "1249,5" → 124950. Geeft null bij ongeldige invoer. */
export function parseEuroToCents(input: string): number | null {
  const cleaned = input.replace(/[€\s]/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(parseFloat(cleaned) * 100);
}

/** 01-12-2026 */
export const formatDate = (d: Date | string) => dateFmt.format(new Date(d));
/** 1 december 2026 */
export const formatDateLong = (d: Date | string) => dateLongFmt.format(new Date(d));
/** 01-12-2026 13:05 */
export const formatDateTime = (d: Date | string) => dateTimeFmt.format(new Date(d)).replace(",", "");
/** 1.250 */
export const formatNumber = (n: number) => numberFmt.format(n);

/** 90 → "1:30 u" */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.abs(minutes % 60);
  return `${h}:${m.toString().padStart(2, "0")} u`;
}

/** Relatieve tijd: "zojuist", "5 minuten geleden", "gisteren" … */
const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
export function formatRelative(d: Date | string, now: Date = new Date()): string {
  const diffSec = Math.round((new Date(d).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 45) return "zojuist";
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  return formatDate(d);
}

/** Bestandsgrootte leesbaar (1024-stappen), bijv. "4,2 MB". */
export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  const u = ["KB", "MB", "GB", "TB"];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString("nl-NL", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u[i]}`;
}
