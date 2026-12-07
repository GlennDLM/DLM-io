/**
 * Uren, losse uren, agenda en capaciteit – gedeelde, pure logica.
 */
import type { Tone } from "@/components/ui/badge";

// ───────────────────────── Uren invoeren en tonen ─────────────────────────

/** "1,5", "1.5", "1:30", "90m", "2u", "45" (= minuten als ≥ 15 en zonder decimalen? nee: uren) → minuten. */
export function parseDuration(input: string): number | null {
  const v = input.trim().toLowerCase().replace(/\s+/g, "");
  if (!v) return null;
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,3}):([0-5]\d)$/.exec(v))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = /^(\d{1,4})m(in)?$/.exec(v))) return Number(m[1]);
  if ((m = /^(\d{1,3})(?:[.,](\d{1,2}))?(u|h|uur)?$/.exec(v))) {
    const n = Number(`${m[1]}.${m[2] ?? 0}`);
    return Math.round(n * 60);
  }
  if ((m = /^(\d{1,3})u(\d{1,2})m?$/.exec(v))) return Number(m[1]) * 60 + Number(m[2]);
  return null;
}

/** 90 → "1:30" */
export const formatHM = (min: number) => `${Math.floor(min / 60)}:${String(Math.abs(min % 60)).padStart(2, "0")}`;
/** 90 → "1,5" (uren met hooguit 2 decimalen) */
export const formatHours = (min: number) => String(Math.round((min / 60) * 100) / 100).replace(".", ",");

/** Timer → minuten, naar boven afgerond op hele minuten (minimaal 1). */
export const timerMinutes = (startedAt: Date, now = new Date()) => Math.max(1, Math.ceil((now.getTime() - startedAt.getTime()) / 60_000));

export const WORK_TYPES = ["Ontwerp", "Development", "Content", "Advertising", "SEO", "Fotografie & video", "Overleg / klantcontact", "Projectmanagement", "Support", "Administratie", "Overig"];

export const TIME_KIND = { CONTRACT: "Contract / project", LOOSE: "Los werk", INTERNAL: "Intern" } as const;
export type TimeKindKey = keyof typeof TIME_KIND;

export const TIME_STATUS = {
  PENDING: { label: "Ter goedkeuring", tone: "warning" },
  APPROVED: { label: "Goedgekeurd", tone: "success" },
  REJECTED: { label: "Afgekeurd", tone: "danger" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type TimeStatusKey = keyof typeof TIME_STATUS;

// ───────────────────────── Weken (Europe/Amsterdam) ─────────────────────────

const DAY = 86_400_000;
/** Datum "YYYY-MM-DD" → UTC-middernacht. */
export const dayDate = (s: string) => new Date(`${s}T00:00:00Z`);
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
/** Maandag van de week waarin d valt (d = UTC-middernacht van een kalenderdag). */
export function weekStart(d: Date): Date {
  const dow = (d.getUTCDay() + 6) % 7; // ma = 0
  return new Date(d.getTime() - dow * DAY);
}
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
/** ISO-weeknummer. */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t.getTime() - firstThursday.getTime()) / DAY - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}
export const monthKey = (d: Date) => d.toISOString().slice(0, 7);
export const formatMonth = (key: string) => new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

// ───────────────────────── Capaciteit ─────────────────────────

/**
 * Capaciteit van een medewerker in een periode: contracturen verdeeld over de werkdagen,
 * minus dagen verlof/afwezigheid. Gepland = geschatte uren van open taken met een deadline
 * in de periode + afspraken (niet hele dag).
 */
export function capacity(opts: {
  weeklyMinutes: number | null; workDays: number[]; from: Date; days: number; absentDays: Set<string>; plannedMinutes: number;
}) {
  const workDays = opts.workDays.length ? opts.workDays : [1, 2, 3, 4, 5];
  const perDay = opts.weeklyMinutes ? opts.weeklyMinutes / workDays.length : 0;
  let available = 0, absent = 0, workdaysInPeriod = 0;
  for (let i = 0; i < opts.days; i++) {
    const d = addDays(opts.from, i);
    const dow = ((d.getUTCDay() + 6) % 7) + 1; // 1 = ma … 7 = zo
    if (!workDays.includes(dow)) continue;
    workdaysInPeriod++;
    if (opts.absentDays.has(isoDay(d))) { absent++; continue; }
    available += perDay;
  }
  available = Math.round(available);
  const load = available > 0 ? Math.round((opts.plannedMinutes / available) * 100) : opts.plannedMinutes > 0 ? 999 : 0;
  return { available, planned: opts.plannedMinutes, free: available - opts.plannedMinutes, absentDays: absent, workdays: workdaysInPeriod, load,
    state: (load > 100 ? "over" : load >= 85 ? "full" : "ok") as "over" | "full" | "ok" };
}

// ───────────────────────── Agenda ─────────────────────────

export const EVENT_TYPE = {
  APPOINTMENT: { label: "Afspraak", tone: "accent" },
  SHOOT: { label: "Shoot / opname", tone: "content" },
  MEETING: { label: "Overleg", tone: "web" },
  COMPANY: { label: "Bedrijf", tone: "social" },
  LEAVE: { label: "Verlof", tone: "warning" },
  ABSENCE: { label: "Afwezig", tone: "neutral" },
  OTHER: { label: "Overig", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type EventTypeKey = keyof typeof EVENT_TYPE;
export const ABSENCE_TYPES: EventTypeKey[] = ["LEAVE", "ABSENCE"];

/** Kalenderdagen (YYYY-MM-DD, Amsterdam) die een item beslaat. */
export function eventDays(startsAt: Date, endsAt: Date, allDay: boolean): string[] {
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(d);
  const first = dayDate(allDay ? isoDay(startsAt) : fmt(startsAt));
  const lastStr = allDay ? isoDay(endsAt) : fmt(new Date(endsAt.getTime() - 1));
  const last = dayDate(lastStr < isoDay(first) ? isoDay(first) : lastStr);
  const out: string[] = [];
  for (let d = first; d <= last && out.length < 370; d = addDays(d, 1)) out.push(isoDay(d));
  return out;
}

// ───────────────────────── Losse uren ─────────────────────────

export const LOOSE_STATUS = {
  SUBMITTED: { label: "Ingediend", tone: "accent" },
  IN_REVIEW: { label: "Ter beoordeling", tone: "web" },
  INFO_NEEDED: { label: "Info nodig", tone: "warning" },
  APPROVED: { label: "Goedgekeurd", tone: "success" },
  READY_TO_INVOICE: { label: "Klaar voor facturatie", tone: "content" },
  INVOICED: { label: "Gefactureerd", tone: "social" },
  PAID: { label: "Betaald", tone: "success" },
  IN_CONTRACT: { label: "Binnen contract", tone: "neutral" },
  NON_BILLABLE: { label: "Niet-declarabel", tone: "neutral" },
  REJECTED: { label: "Afgewezen", tone: "danger" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type LooseStatusKey = keyof typeof LOOSE_STATUS;
export const LOOSE_STATUS_KEYS = Object.keys(LOOSE_STATUS) as LooseStatusKey[];
/** Nog niet verwerkt door Arshed. */
export const LOOSE_OPEN: LooseStatusKey[] = ["SUBMITTED", "IN_REVIEW", "INFO_NEEDED"];
/** Mag de medewerker zelf nog aanpassen? */
export const looseEditableByOwner = (s: LooseStatusKey) => s === "SUBMITTED" || s === "INFO_NEEDED";

/** Toegestane besluiten van Arshed per huidige status (masterplan §16.3/16.5). */
export const LOOSE_DECISIONS: Record<LooseStatusKey, LooseStatusKey[]> = {
  SUBMITTED: ["IN_REVIEW", "APPROVED", "NON_BILLABLE", "IN_CONTRACT", "INFO_NEEDED", "REJECTED"],
  IN_REVIEW: ["APPROVED", "NON_BILLABLE", "IN_CONTRACT", "INFO_NEEDED", "REJECTED"],
  INFO_NEEDED: ["IN_REVIEW", "APPROVED", "NON_BILLABLE", "IN_CONTRACT", "REJECTED"],
  APPROVED: ["IN_REVIEW", "NON_BILLABLE", "IN_CONTRACT", "REJECTED"],
  READY_TO_INVOICE: [], // via het facturatieverzoek
  INVOICED: [],
  PAID: [],
  IN_CONTRACT: ["IN_REVIEW"],
  NON_BILLABLE: ["IN_REVIEW"],
  REJECTED: ["IN_REVIEW"],
};

export const formatLooseNumber = (n: number) => `L-${String(n).padStart(4, "0")}`;
export const formatInvoiceNumber = (n: number) => `F-${String(n).padStart(4, "0")}`;

/** Bedrag van één regel: minuten × tarief, minus korting, afgerond op centen. */
export function lineCents(minutes: number, rateCents: number, discountPercent = 0): number {
  return Math.round((minutes / 60) * rateCents * (1 - Math.min(100, Math.max(0, discountPercent)) / 100));
}

/**
 * Facturatieregels: losse uren groeperen per tarief (en korting), zodat verschillende
 * uurtarieven apart worden berekend (masterplan §16.4).
 */
export function invoiceLines(items: { minutes: number; rateCents: number; discountPercent: number | null; rateName: string }[]) {
  const map = new Map<string, { rateName: string; rateCents: number; discountPercent: number; minutes: number }>();
  for (const it of items) {
    const d = it.discountPercent ?? 0;
    const key = `${it.rateCents}|${d}|${it.rateName}`;
    const cur = map.get(key) ?? { rateName: it.rateName, rateCents: it.rateCents, discountPercent: d, minutes: 0 };
    cur.minutes += it.minutes;
    map.set(key, cur);
  }
  const lines = [...map.values()].map((l) => ({ ...l, cents: lineCents(l.minutes, l.rateCents, l.discountPercent) }));
  return { lines, totalCents: lines.reduce((s, l) => s + l.cents, 0), totalMinutes: lines.reduce((s, l) => s + l.minutes, 0) };
}

export const INVOICE_REQUEST_STATUS: Record<"OPEN" | "INVOICED" | "PAID" | "CANCELLED", { label: string; tone: "neutral" | "social" | "success" | "content" }> = {
  OPEN: { label: "Open", tone: "content" }, INVOICED: { label: "Gefactureerd", tone: "social" }, PAID: { label: "Betaald", tone: "success" }, CANCELLED: { label: "Geannuleerd", tone: "neutral" },
};
