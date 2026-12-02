/**
 * CRM – gedeelde, pure logica (geen database): labels, klantnummers,
 * gezondheidssignalen en CSV-import/-export. Server en client gebruiken dit.
 */
import type { Tone } from "@/components/ui/badge";

export const CLIENT_STATUS = {
  PROSPECT: { label: "Prospect", tone: "accent" },
  ACTIVE: { label: "Actief", tone: "success" },
  PROJECT: { label: "Projectklant", tone: "web" },
  PAUSED: { label: "Gepauzeerd", tone: "warning" },
  FORMER: { label: "Oud-klant", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type ClientStatusKey = keyof typeof CLIENT_STATUS;
export const CLIENT_STATUS_KEYS = Object.keys(CLIENT_STATUS) as ClientStatusKey[];

export const CLIENT_HEALTH = {
  GOOD: { label: "Goed", tone: "success" },
  ATTENTION: { label: "Aandacht", tone: "warning" },
  RISK: { label: "Risico", tone: "danger" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type ClientHealthKey = keyof typeof CLIENT_HEALTH;
export const CLIENT_HEALTH_KEYS = Object.keys(CLIENT_HEALTH) as ClientHealthKey[];

export const NOTE_TYPES = {
  NOTE: { label: "Notitie", contact: false },
  CALL: { label: "Telefoongesprek", contact: true },
  MEETING: { label: "Afspraak / gesprek", contact: true },
  EMAIL: { label: "E-mail", contact: true },
} as const;
export type NoteTypeKey = keyof typeof NOTE_TYPES;

export const DECISION_AUTHORITY = {
  NONE: "Geen",
  ADVISES: "Adviseert",
  DECIDES: "Beslist",
} as const;
export type DecisionAuthorityKey = keyof typeof DECISION_AUTHORITY;

export const CONTACT_ROLES = [
  { key: "isPrimary", label: "Primair" },
  { key: "isFinancial", label: "Financieel" },
  { key: "isMarketing", label: "Marketing" },
  { key: "canApprove", label: "Mag goedkeuren" },
] as const;

export const PREFERRED_CHANNELS = ["E-mail", "Telefoon", "WhatsApp", "Teams / video", "Persoonlijk"];
export const CLIENT_SOURCES = ["Website", "Doorverwijzing", "Netwerk", "Social media", "Google", "Bestaande relatie", "Overig"];

export const formatClientNumber = (n: number) => `K-${String(n).padStart(4, "0")}`;
export function parseClientNumber(v: string): number | null {
  const m = /^\s*k?-?\s*0*(\d{1,7})\s*$/i.exec(v);
  return m ? Number(m[1]) : null;
}

/** Tags: trimmen, dubbele weg (hoofdletterongevoelig), max 20 van max 40 tekens. */
export function normalizeTags(input: string | string[]): string[] {
  const list = (Array.isArray(input) ? input : input.split(/[,;]/)).map((t) => t.trim().replace(/\s+/g, " ")).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of list) {
    const k = t.toLowerCase();
    if (seen.has(k) || t.length > 40) continue;
    seen.add(k);
    out.push(t);
    if (out.length >= 20) break;
  }
  return out;
}

/** Website netjes maken: zonder schema → https://. Alleen http(s) toegestaan. */
export function normalizeUrl(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  const withScheme = /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

// ───────────────────────── Klantgezondheid ─────────────────────────

export type HealthSignal = { tone: "success" | "warning" | "danger" | "neutral"; text: string };

/**
 * Feitelijke signalen naast de handmatige score (masterplan §7.4: redenen altijd zichtbaar).
 * Alleen gegevens die in fase 4 bestaan; latere fases voegen indicatoren toe
 * (taken, facturen, contracten, tevredenheid).
 */
export function healthSignals(c: {
  status: ClientStatusKey; lastContactAt: Date | null; hasPrimaryContact: boolean; hasAccountManager: boolean; now?: Date;
}): HealthSignal[] {
  const now = c.now ?? new Date();
  const out: HealthSignal[] = [];
  const relevant = c.status === "ACTIVE" || c.status === "PROJECT";
  if (c.lastContactAt) {
    const days = Math.floor((now.getTime() - c.lastContactAt.getTime()) / 86_400_000);
    const text = days <= 0 ? "Laatste contact: vandaag" : `Laatste contact: ${days} ${days === 1 ? "dag" : "dagen"} geleden`;
    out.push({ tone: !relevant ? "neutral" : days > 90 ? "danger" : days > 45 ? "warning" : "success", text });
  } else {
    out.push({ tone: relevant ? "warning" : "neutral", text: "Nog geen contactmoment vastgelegd" });
  }
  if (!c.hasPrimaryContact) out.push({ tone: relevant ? "warning" : "neutral", text: "Geen primaire contactpersoon" });
  if (!c.hasAccountManager) out.push({ tone: relevant ? "warning" : "neutral", text: "Geen accountmanager" });
  if (c.status === "PAUSED") out.push({ tone: "warning", text: "Klant is gepauzeerd" });
  return out;
}

// ───────────────────────── CSV ─────────────────────────

/** Kolommen voor import en export (export = import-sjabloon + klantnummer). */
export const CSV_COLUMNS = [
  { key: "number", header: "Klantnummer" },
  { key: "name", header: "Bedrijfsnaam" },
  { key: "legalName", header: "Statutaire naam" },
  { key: "status", header: "Status" },
  { key: "industry", header: "Branche" },
  { key: "kvkNumber", header: "KvK-nummer" },
  { key: "vatNumber", header: "Btw-nummer" },
  { key: "website", header: "Website" },
  { key: "phone", header: "Telefoon" },
  { key: "email", header: "E-mail" },
  { key: "addressLine", header: "Adres" },
  { key: "postalCode", header: "Postcode" },
  { key: "city", header: "Plaats" },
  { key: "country", header: "Land" },
  { key: "accountManager", header: "Accountmanager" },
  { key: "startDate", header: "Klant sinds" },
  { key: "source", header: "Herkomst" },
  { key: "tags", header: "Tags" },
  { key: "health", header: "Gezondheid" },
  { key: "contactName", header: "Contactpersoon" },
  { key: "contactEmail", header: "E-mail contactpersoon" },
  { key: "contactPhone", header: "Telefoon contactpersoon" },
] as const;
export type CsvKey = (typeof CSV_COLUMNS)[number]["key"];
export type CsvRecord = Partial<Record<CsvKey, string>>;

/** Waarden die Excel als formule zou uitvoeren, onschadelijk maken (CSV-injectie). */
function neutralize(v: string) {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

function escapeCell(v: string, sep: string) {
  const s = neutralize(v);
  return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV met puntkomma (Nederlandse Excel) en BOM, zodat accenten goed openen. */
export function toCsv(rows: CsvRecord[], sep = ";"): string {
  const head = CSV_COLUMNS.map((c) => escapeCell(c.header, sep)).join(sep);
  const body = rows.map((r) => CSV_COLUMNS.map((c) => escapeCell(r[c.key] ?? "", sep)).join(sep));
  return "﻿" + [head, ...body].join("\r\n") + "\r\n";
}

/** RFC 4180-parser; scheidingsteken (; , of tab) wordt uit de kopregel afgeleid. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const counts = [";", ",", "\t"].map((s) => [s, firstLine.split(s).length] as const);
  const sep = counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
/** Herkende kopnamen (ook veelgebruikte alternatieven uit andere CRM's/Excel-lijsten). */
const HEADER_ALIASES: Record<string, CsvKey> = {
  ...Object.fromEntries(CSV_COLUMNS.map((c) => [norm(c.header), c.key])),
  ...Object.fromEntries(CSV_COLUMNS.map((c) => [norm(c.key), c.key])),
  klant: "name", bedrijf: "name", organisatie: "name", naam: "name", company: "name",
  kvk: "kvkNumber", btw: "vatNumber", btwnummer: "vatNumber", telefoonnummer: "phone", email: "email", emailadres: "email",
  straat: "addressLine", adresregel: "addressLine", woonplaats: "city", stad: "city", klantsinds: "startDate", startdatum: "startDate",
  bron: "source", labels: "tags", klantgezondheid: "health", contact: "contactName",
};

export function mapHeaders(header: string[]): { keys: (CsvKey | null)[]; unknown: string[] } {
  const keys = header.map((h) => HEADER_ALIASES[norm(h)] ?? null);
  return { keys, unknown: header.filter((h, i) => h.trim() && !keys[i]) };
}

export function csvToRecords(text: string): { records: CsvRecord[]; unknown: string[] } {
  const [header, ...rows] = parseCsv(text);
  if (!header) return { records: [], unknown: [] };
  const { keys, unknown } = mapHeaders(header);
  const records = rows.map((r) => {
    const rec: CsvRecord = {};
    keys.forEach((k, i) => { if (k) rec[k] = (r[i] ?? "").trim().replace(/^'(?=[=+\-@])/, ""); });
    return rec;
  });
  return { records, unknown };
}

/** Datum uit CSV: 31-12-2024, 31/12/2024 of 2024-12-31. */
export function parseCsvDate(v: string): Date | null {
  const t = v.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t))) [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}

/** Status of gezondheid uit vrije tekst ("Actief", "active", "ACTIVE"). */
export function matchLabel<K extends string>(v: string, map: Record<K, { label: string }>): K | null {
  const t = norm(v);
  if (!t) return null;
  for (const [k, def] of Object.entries(map) as [K, { label: string }][]) {
    if (norm(k) === t || norm(def.label) === t) return k;
  }
  return null;
}
