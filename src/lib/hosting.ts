// Fase 12B: hosting, domeinen, e-mail en licenties. Pure functies (ook gebruikt in tests en in de browser).
import type { Tone } from "@/components/ui/badge";
import { parseCsv, parseCsvDate } from "@/lib/clients";
import { parseEuroToCents } from "@/lib/format";

export type HostingKindKey = "HOSTING" | "DOMAIN" | "EMAIL" | "LICENSE" | "OTHER";
export const HOSTING_KIND: Record<HostingKindKey, { label: string; plural: string; placeholder: string }> = {
  HOSTING: { label: "Hosting", plural: "Hosting", placeholder: "Bijv. Webhosting Pro of VPS 4 GB" },
  DOMAIN: { label: "Domein", plural: "Domeinen", placeholder: "voorbeeld.nl" },
  EMAIL: { label: "E-mail", plural: "E-mail", placeholder: "Bijv. Microsoft 365 Business Basic (5 postvakken)" },
  LICENSE: { label: "Licentie", plural: "Licenties", placeholder: "Bijv. Elementor Pro (25 sites)" },
  OTHER: { label: "Overig", plural: "Overig", placeholder: "Bijv. extra opslag of CDN" },
};
export const HOSTING_KIND_KEYS = Object.keys(HOSTING_KIND) as HostingKindKey[];

export type HostingStatusKey = "PENDING" | "ACTIVE" | "CANCELLED" | "ENDED";
export const HOSTING_STATUS: Record<HostingStatusKey, { label: string; tone: Tone; description: string }> = {
  PENDING: { label: "In aanvraag", tone: "accent", description: "Wordt aangevraagd of verhuisd." },
  ACTIVE: { label: "Actief", tone: "success", description: "Loopt en wordt verlengd." },
  CANCELLED: { label: "Opgezegd", tone: "warning", description: "Opgezegd; loopt tot de verlengdatum en stopt dan." },
  ENDED: { label: "Beëindigd", tone: "neutral", description: "Niet meer actief." },
};
export const HOSTING_STATUS_KEYS = Object.keys(HOSTING_STATUS) as HostingStatusKey[];
/** Telt mee voor kosten, omzet en verlengingen. */
export const RUNNING: HostingStatusKey[] = ["PENDING", "ACTIVE", "CANCELLED"];

export type IntervalKey = "ONCE" | "MONTHLY" | "QUARTERLY" | "YEARLY";
export const INTERVAL: Record<IntervalKey, { label: string; per: string; months: number }> = {
  MONTHLY: { label: "Per maand", per: "p/m", months: 1 },
  QUARTERLY: { label: "Per kwartaal", per: "p/kw", months: 3 },
  YEARLY: { label: "Per jaar", per: "p/j", months: 12 },
  ONCE: { label: "Eenmalig", per: "eenmalig", months: 0 },
};
export const INTERVAL_KEYS: IntervalKey[] = ["YEARLY", "MONTHLY", "QUARTERLY", "ONCE"];

export const COMMON_PROVIDERS = ["TransIP", "Antagonist", "Vimexx", "Hostnet", "Strato", "Yourhosting", "Mijndomein", "Cloudflare", "Hetzner", "Microsoft 365", "Google Workspace", "Elementor", "WP Engine"];

/** Bedrag per periode → bedrag per maand (eenmalig telt niet mee). */
export function monthlyCents(cents: number | null | undefined, interval: IntervalKey): number {
  if (!cents || interval === "ONCE") return 0;
  return cents / INTERVAL[interval].months;
}

/** Volgende verlengdatum: één periode verder (afgekapt op de laatste dag van de maand). */
export function addInterval(from: Date, interval: IntervalKey): Date | null {
  const months = INTERVAL[interval].months;
  if (!months) return null;
  const y = from.getUTCFullYear(), m = from.getUTCMonth() + months, d = from.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last)));
}

const DAY = 86_400_000;
export type RenewalState = "none" | "overdue" | "soon" | "ok";
/** Verloopt/verlengt binnen `days` dagen → soon; datum voorbij (en niet automatisch verlengd) → overdue. */
export function renewalState(renewal: Date | string | null, status: HostingStatusKey, days: number, today: Date): RenewalState {
  if (!renewal || status === "ENDED") return "none";
  const r = new Date(renewal).getTime(), t = today.getTime();
  if (r < t) return "overdue";
  if (r <= t + days * DAY) return "soon";
  return "ok";
}

export type CheckState = "off" | "unchecked" | "ok" | "warning" | "error";
export const SSL_WARN_DAYS = 21;
/** Uitkomst van de laatste controle: fout (onbereikbaar/SSL verlopen/ongeldig), waarschuwing (SSL binnen 21 dagen) of ok. */
export function checkState(a: { checkEnabled: boolean; checkedAt: Date | string | null; reachable: boolean | null; sslValidTo: Date | string | null; checkError: string | null }, now: Date): CheckState {
  if (!a.checkEnabled) return "off";
  if (!a.checkedAt) return "unchecked";
  if (a.reachable === false || a.checkError) return "error";
  if (!a.sslValidTo) return "error";
  const left = new Date(a.sslValidTo).getTime() - now.getTime();
  if (left < 0) return "error";
  if (left < SSL_WARN_DAYS * DAY) return "warning";
  return "ok";
}

/** "https://www.Voorbeeld.nl/pad" → "www.voorbeeld.nl"; null als het geen geldige domeinnaam is. */
export function normalizeDomain(input: string): string | null {
  const t = input.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "").replace(/\.$/, "");
  if (!t) return null;
  let host: string;
  try { host = new URL(`https://${t}`).hostname; } catch { return null; }
  if (host.length > 253 || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(host)) return null;
  return host;
}

/** Alleen openbare adressen mogen gecontroleerd worden (geen interne netwerken; bescherming tegen SSRF). */
export function isPublicIp(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip.replace(/^::ffff:/i, ""));
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if ([a, b, Number(v4[3]), Number(v4[4])].some((n) => n > 255)) return false;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // link-local / metadata
    if (a === 172 && b >= 16 && b <= 31) return false;
    const c = Number(v4[3]);
    if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  const x = ip.toLowerCase();
  if (!x.includes(":")) return false;
  if (x === "::" || x === "::1") return false;
  if (/^f[cd]/.test(x)) return false; // unique local
  if (/^fe[89ab]/.test(x)) return false; // link-local
  if (/^ff/.test(x)) return false; // multicast
  if (x.startsWith("::ffff:")) return false; // niet-herkende gemapte vorm
  if (x.startsWith("64:ff9b:") || x.startsWith("2001:db8")) return false;
  return true;
}

// ───────────────────────── CSV-import ─────────────────────────

export type HostingCsvRow = {
  line: number; kind: HostingKindKey; name: string; client: string | null; provider: string | null; plan: string | null;
  startDate: string | null; renewalDate: string | null; interval: IntervalKey; costCents: number | null; priceCents: number | null;
  autoRenew: boolean; notes: string | null;
};
export type HostingCsvResult = { rows: HostingCsvRow[]; errors: { line: number; message: string }[]; unknown: string[] };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
type Col = "kind" | "name" | "client" | "provider" | "plan" | "startDate" | "renewalDate" | "interval" | "cost" | "price" | "autoRenew" | "notes";
const HEADERS: Record<string, Col> = {
  soort: "kind", type: "kind", naam: "name", domein: "name", domeinnaam: "name", pakket: "plan", product: "plan", klant: "client", bedrijf: "client",
  leverancier: "provider", provider: "provider", registrar: "provider", hostingpartij: "provider", startdatum: "startDate", start: "startDate",
  verlengdatum: "renewalDate", verloopdatum: "renewalDate", vervaldatum: "renewalDate", verlenging: "renewalDate", periode: "interval", termijn: "interval",
  inkoop: "cost", inkoopprijs: "cost", kosten: "cost", verkoop: "price", verkoopprijs: "price", prijs: "price",
  automatischverlengen: "autoRenew", autoverlengen: "autoRenew", notities: "notes", notitie: "notes", opmerking: "notes",
};
const KIND_WORDS: Record<string, HostingKindKey> = { hosting: "HOSTING", webhosting: "HOSTING", vps: "HOSTING", server: "HOSTING", domein: "DOMAIN", domain: "DOMAIN", domeinnaam: "DOMAIN", email: "EMAIL", mail: "EMAIL", licentie: "LICENSE", license: "LICENSE", plugin: "LICENSE", overig: "OTHER", anders: "OTHER" };
const INTERVAL_WORDS: Record<string, IntervalKey> = { jaar: "YEARLY", jaarlijks: "YEARLY", perjaar: "YEARLY", yearly: "YEARLY", maand: "MONTHLY", maandelijks: "MONTHLY", permaand: "MONTHLY", monthly: "MONTHLY", kwartaal: "QUARTERLY", perkwartaal: "QUARTERLY", quarterly: "QUARTERLY", eenmalig: "ONCE", once: "ONCE" };
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** CSV (puntkomma of komma) met kopregel → regels om te importeren, met fouten per regel. */
export function parseHostingCsv(text: string): HostingCsvResult {
  const [header, ...rest] = parseCsv(text);
  if (!header) return { rows: [], errors: [{ line: 1, message: "Het bestand is leeg." }], unknown: [] };
  const cols = header.map((h) => HEADERS[norm(h)] ?? null);
  const unknown = header.filter((h, i) => h.trim() && !cols[i]);
  const errors: HostingCsvResult["errors"] = [];
  if (!cols.includes("name")) return { rows: [], errors: [{ line: 1, message: "Kolom 'naam' (of 'domein') ontbreekt." }], unknown };
  const rows: HostingCsvRow[] = [];
  rest.forEach((r, i) => {
    const line = i + 2;
    if (r.every((c) => !c.trim())) return;
    const v: Partial<Record<Col, string>> = {};
    cols.forEach((c, j) => { if (c) v[c] = (r[j] ?? "").trim().replace(/^'(?=[=+\-@])/, ""); });
    const kindRaw = norm(v.kind ?? "");
    const kind: HostingKindKey | undefined = kindRaw ? KIND_WORDS[kindRaw] ?? (HOSTING_KIND_KEYS.find((k) => norm(k) === kindRaw)) : "DOMAIN";
    if (!kind) return void errors.push({ line, message: `Onbekende soort "${v.kind}". Gebruik hosting, domein, e-mail, licentie of overig.` });
    let name = (v.name ?? "").slice(0, 200);
    if (!name) return void errors.push({ line, message: "Naam ontbreekt." });
    if (kind === "DOMAIN") {
      const d = normalizeDomain(name);
      if (!d) return void errors.push({ line, message: `"${name}" is geen geldige domeinnaam.` });
      name = d;
    }
    const intRaw = norm(v.interval ?? "");
    const interval = intRaw ? INTERVAL_WORDS[intRaw] : "YEARLY";
    if (!interval) return void errors.push({ line, message: `Onbekende periode "${v.interval}". Gebruik jaar, maand, kwartaal of eenmalig.` });
    const date = (key: "startDate" | "renewalDate") => {
      const raw = v[key];
      if (!raw) return { ok: true as const, value: null };
      const d = parseCsvDate(raw);
      return d ? { ok: true as const, value: iso(d) } : { ok: false as const, raw };
    };
    const sd = date("startDate"), rd = date("renewalDate");
    if (!sd.ok) return void errors.push({ line, message: `Ongeldige startdatum "${sd.raw}".` });
    if (!rd.ok) return void errors.push({ line, message: `Ongeldige verlengdatum "${rd.raw}".` });
    const money = (raw: string | undefined) => (raw ? parseEuroToCents(raw) : null);
    const cost = money(v.cost), price = money(v.price);
    if (v.cost && (cost === null || cost < 0)) return void errors.push({ line, message: `Ongeldig inkoopbedrag "${v.cost}".` });
    if (v.price && (price === null || price < 0)) return void errors.push({ line, message: `Ongeldig verkoopbedrag "${v.price}".` });
    const ar = norm(v.autoRenew ?? "");
    rows.push({
      line, kind, name, client: v.client || null, provider: v.provider || null, plan: v.plan || null,
      startDate: sd.value, renewalDate: rd.value, interval, costCents: cost, priceCents: price,
      autoRenew: !["nee", "no", "n", "0", "false", "uit"].includes(ar), notes: v.notes?.slice(0, 2000) || null,
    });
  });
  return { rows, errors, unknown };
}

export const HOSTING_CSV_EXAMPLE = "soort;naam;klant;leverancier;pakket;verlengdatum;periode;inkoop;verkoop\ndomein;voorbeeld.nl;Bakkerij Voorbeeld;TransIP;;01-03-2027;jaar;4,99;15,00\nhosting;Webhosting Pro;Bakkerij Voorbeeld;Antagonist;Pro;01-03-2027;jaar;60,00;180,00";
