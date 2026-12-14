/**
 * Taken – gedeelde, pure logica (geen database): labels, statussen, herhaling,
 * @vermeldingen en deadlinegroepen. Server en client gebruiken dit.
 */
import type { Tone } from "@/components/ui/badge";

export const TASK_STATUS = {
  NEW: { label: "Nieuw", tone: "neutral" },
  TODO: { label: "Te doen", tone: "neutral" },
  PLANNED: { label: "Ingepland", tone: "accent" },
  IN_PROGRESS: { label: "Mee bezig", tone: "web" },
  WAITING_COLLEAGUE: { label: "Wacht op collega", tone: "warning" },
  WAITING_CLIENT: { label: "Wacht op klant", tone: "warning" },
  REVIEW: { label: "Ter controle", tone: "content" },
  APPROVED: { label: "Goedgekeurd", tone: "success" },
  DONE: { label: "Afgerond", tone: "success" },
  CANCELLED: { label: "Geannuleerd", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type TaskStatusKey = keyof typeof TASK_STATUS;
export const TASK_STATUS_KEYS = Object.keys(TASK_STATUS) as TaskStatusKey[];
/** Afgesloten statussen tellen niet mee als "open werk". */
export const CLOSED_STATUSES: TaskStatusKey[] = ["DONE", "CANCELLED"];
export const OPEN_STATUSES = TASK_STATUS_KEYS.filter((s) => !CLOSED_STATUSES.includes(s));
export const isClosed = (s: TaskStatusKey) => CLOSED_STATUSES.includes(s);
/** Kolommen op het bord (geannuleerd staat er niet op; te vinden via het filter). */
export const BOARD_COLUMNS: TaskStatusKey[] = ["NEW", "TODO", "PLANNED", "IN_PROGRESS", "WAITING_COLLEAGUE", "WAITING_CLIENT", "REVIEW", "APPROVED", "DONE"];

export const TASK_PRIORITY = {
  LOW: { label: "Laag", tone: "neutral", rank: 1 },
  NORMAL: { label: "Normaal", tone: "neutral", rank: 2 },
  HIGH: { label: "Hoog", tone: "warning", rank: 3 },
  URGENT: { label: "Urgent", tone: "danger", rank: 4 },
} as const satisfies Record<string, { label: string; tone: Tone; rank: number }>;
export type TaskPriorityKey = keyof typeof TASK_PRIORITY;
export const TASK_PRIORITY_KEYS = Object.keys(TASK_PRIORITY) as TaskPriorityKey[];

export const TASK_KIND = {
  INTERNAL: "Intern",
  CLIENT: "Klantwerk",
  CONTRACT: "Contractwerk",
  BILLABLE: "Los te factureren",
} as const;
export type TaskKindKey = keyof typeof TASK_KIND;
export const TASK_KIND_KEYS = Object.keys(TASK_KIND) as TaskKindKey[];

export const TASK_RECURRENCE = {
  NONE: "Niet herhalen",
  WEEKLY: "Iedere week",
  MONTHLY: "Iedere maand",
  QUARTERLY: "Ieder kwartaal",
  YEARLY: "Ieder jaar",
} as const;
export type TaskRecurrenceKey = keyof typeof TASK_RECURRENCE;
export const TASK_RECURRENCE_KEYS = Object.keys(TASK_RECURRENCE) as TaskRecurrenceKey[];

export const formatTaskNumber = (n: number) => `T-${String(n).padStart(4, "0")}`;
export function parseTaskNumber(v: string): number | null {
  const m = /^\s*t-?\s*0*(\d{1,7})\s*$/i.exec(v);
  return m ? Number(m[1]) : null;
}

/** Datum als "YYYY-MM-DD" (kalenderdag, zonder tijdzoneverschuiving). */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
/** Vandaag in Europe/Amsterdam als UTC-middernacht (zelfde vorm als @db.Date). */
export function todayAmsterdam(now = new Date()): Date {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${s}T00:00:00Z`);
}

/** Volgende deadline voor een terugkerende taak. Maanden lopen af op de laatste dag (31 jan → 28/29 feb). */
export function nextDueDate(from: Date, rule: TaskRecurrenceKey): Date | null {
  if (rule === "NONE") return null;
  if (rule === "WEEKLY") return new Date(from.getTime() + 7 * 86_400_000);
  const months = rule === "MONTHLY" ? 1 : rule === "QUARTERLY" ? 3 : 12;
  const y = from.getUTCFullYear(), m = from.getUTCMonth() + months, d = from.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last)));
}

export type DueBucket = "overdue" | "today" | "week" | "later" | "none";
export const DUE_BUCKETS: Record<DueBucket, string> = { overdue: "Te laat", today: "Vandaag", week: "Komende 7 dagen", later: "Later", none: "Zonder deadline" };

export function dueBucket(due: Date | null, today: Date): DueBucket {
  if (!due) return "none";
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  if (diff <= 7) return "week";
  return "later";
}

/** Korte omschrijving van een deadline: "vandaag", "morgen", "2 dagen te laat", "vr 12 dec". */
export function describeDue(due: Date, today: Date): string {
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return "vandaag";
  if (diff === 1) return "morgen";
  if (diff === -1) return "gisteren";
  if (diff < 0) return `${-diff} dagen te laat`;
  return new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(due);
}

// ───────────────────────── @vermeldingen ─────────────────────────

/**
 * Welke van de opgegeven medewerkers worden in de tekst met "@Voornaam Achternaam" genoemd?
 * Langste namen eerst, zodat "@Isa van der Laan" niet als "@Isa" wordt gelezen.
 */
export function findMentions(body: string, people: { id: string; name: string }[]): string[] {
  const found = new Set<string>();
  let rest = body;
  const sorted = [...people].filter((p) => p.name.trim()).sort((a, b) => b.name.length - a.name.length);
  for (const p of sorted) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])@${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");
    if (re.test(rest)) {
      found.add(p.id);
      rest = rest.replace(re, "$1");
    }
  }
  return [...found];
}

/** Splitst tekst in stukken zodat @vermeldingen gemarkeerd kunnen worden. */
export function splitMentions(body: string, names: string[]): { text: string; mention: boolean }[] {
  const sorted = [...names].filter(Boolean).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!sorted.length) return [{ text: body, mention: false }];
  const re = new RegExp(`@(?:${sorted.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const out: { text: string; mention: boolean }[] = [];
  let last = 0;
  for (const m of body.matchAll(re)) {
    if (m.index! > last) out.push({ text: body.slice(last, m.index), mention: false });
    out.push({ text: m[0], mention: true });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ text: body.slice(last), mention: false });
  return out;
}

/** Sorteerwaarde tussen twee buren (voor slepen op het bord). */
export function between(before: number | null, after: number | null): number {
  if (before === null && after === null) return 1000;
  if (before === null) return after! - 1000;
  if (after === null) return before + 1000;
  return (before + after) / 2;
}

export const NOTIFICATION_TYPES = {
  "task.assigned": "Taak aan jou toegewezen",
  "task.mention": "Je bent genoemd (@vermelding)",
  "task.comment": "Nieuwe reactie op een taak van jou",
  "task.review": "Taak staat ter controle",
  "task.done": "Een collega heeft een taak afgerond",
  "task.due": "Deadline nadert (vandaag of morgen)",
  "task.overdue": "Deadline verlopen",
  "project.member": "Toegevoegd aan een project of projectleider geworden",
  "project.delivery": "Oplevering goedgekeurd of revisie gevraagd (projectleider)",
  "hours.rejected": "Je uren zijn afgekeurd",
  "loose.submitted": "Nieuwe losse uren ingediend (voor wie ze verwerkt)",
  "loose.status": "Status van je losse uren gewijzigd",
  "calendar.invite": "Uitnodiging voor een afspraak",
  "transfer.downloaded": "Je transfer is voor het eerst gedownload",
  "sales.assigned": "Lead of kans aan jou toegewezen",
  "sales.followup": "Opvolging van een lead of offerte staat gepland",
  "quote.review": "Offerte wacht op jouw goedkeuring",
  "quote.status": "Offerte goedgekeurd, bekeken, geaccepteerd of afgewezen",
  "contract.signal": "Contract kan binnenkort worden opgezegd of loopt af",
  "onboarding.delivered": "Klant heeft onboardinginformatie aangeleverd",
  "report.input": "Je input wordt gevraagd voor een rapportage",
  "report.review": "Rapportage staat ter controle",
  "report.status": "Status van je rapportage gewijzigd (goedgekeurd, gedeeld, nieuw aangemaakt)",
  "website.assigned": "Je bent verantwoordelijk gemaakt voor een website of sitemappagina",
  "hosting.assigned": "Je bent verantwoordelijk gemaakt voor hosting, een domein, e-mail of een licentie",
  "hosting.alert": "Probleem met een domein: SSL-certificaat (bijna) verlopen of website niet bereikbaar",
} as const;
export type NotificationType = keyof typeof NOTIFICATION_TYPES;
/** Standaard per e-mail: toewijzingen, vermeldingen en verlopen deadlines. */
export const EMAIL_DEFAULTS: Record<NotificationType, boolean> = {
  "task.assigned": true, "task.mention": true, "task.comment": false, "task.review": true, "task.done": false, "task.due": false, "task.overdue": true,
  "project.member": true, "project.delivery": true,
  "hours.rejected": true, "loose.submitted": true, "loose.status": true, "calendar.invite": false, "transfer.downloaded": false,
  "sales.assigned": true, "sales.followup": false, "quote.review": true, "quote.status": true,
  "contract.signal": true, "onboarding.delivered": false,
  "report.input": true, "report.review": true, "report.status": false,
  "website.assigned": false, "hosting.assigned": false, "hosting.alert": true,
};
