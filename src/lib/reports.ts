/**
 * Rapportages (fase 11, masterplan §18): types, blokken, statussen, sjablonen en periodes.
 * Gedeeld door server, bouwer, online weergave en PDF. Ontbrekende waarden zijn altijd `null`, nooit 0.
 */
import { z } from "zod";

export const reportCode = (n: number) => `R-${String(n).padStart(4, "0")}`;

// ───────────────────────── Types (§18.1) ─────────────────────────

export const REPORT_TYPES = {
  marketing: "Maandrapportage online marketing",
  seo: "SEO-rapportage",
  geo: "GEO-rapportage",
  advertising: "Advertisingrapportage",
  social: "Socialmediarapportage",
  content: "Contentrapportage",
  website: "Websiteprestatie-rapportage",
  onderhoud: "Websiteonderhoudsrapportage",
  project: "Projectrapportage",
  kwartaal: "Kwartaalrapportage",
  jaar: "Jaarrapportage",
  gecombineerd: "Algemene gecombineerde klantrapportage",
  management: "Interne managementrapportage",
  vrij: "Vrije rapportage",
} as const;
export type ReportType = keyof typeof REPORT_TYPES;
export const reportTypeLabel = (t: string) => REPORT_TYPES[t as ReportType] ?? t;

// ───────────────────────── Statussen (§18.7) ─────────────────────────

export type ReportStatusKey = "CONCEPT" | "PREPARING" | "AWAITING_INPUT" | "IN_REVIEW" | "APPROVED" | "SHARED" | "ARCHIVED";
type Tone = "neutral" | "accent" | "success" | "warning" | "danger";
export const REPORT_STATUS: Record<ReportStatusKey, { label: string; tone: Tone }> = {
  CONCEPT: { label: "Concept", tone: "neutral" },
  PREPARING: { label: "In voorbereiding", tone: "accent" },
  AWAITING_INPUT: { label: "Wacht op input", tone: "warning" },
  IN_REVIEW: { label: "Ter controle", tone: "warning" },
  APPROVED: { label: "Goedgekeurd", tone: "success" },
  SHARED: { label: "Gedeeld met klant", tone: "success" },
  ARCHIVED: { label: "Gearchiveerd", tone: "neutral" },
};
export const REPORT_STATUS_ORDER = Object.keys(REPORT_STATUS) as ReportStatusKey[];
/** Statussen die je met de hand kiest; goedkeuren, delen en archiveren hebben eigen knoppen en rechten. */
export const WORK_STATUSES: ReportStatusKey[] = ["CONCEPT", "PREPARING", "AWAITING_INPUT", "IN_REVIEW"];
/** Na goedkeuring ligt de inhoud vast; heropenen maakt hem weer bewerkbaar (gedeelde versies blijven bewaard). */
export const isLocked = (s: ReportStatusKey) => s === "APPROVED" || s === "SHARED" || s === "ARCHIVED";

export type ReportFrequencyKey = "MONTHLY" | "QUARTERLY" | "YEARLY";
export const REPORT_FREQUENCY: Record<ReportFrequencyKey, string> = { MONTHLY: "Maandelijks", QUARTERLY: "Per kwartaal", YEARLY: "Jaarlijks" };

// ───────────────────────── Blokken (§18.2) ─────────────────────────

const num = z.number().finite().nullable();
const str = (max: number) => z.string().max(max);
export const sourceSchema = z.object({ label: str(120), period: str(80).optional(), fetchedAt: z.string().max(40).optional() }).nullable().optional();
export const UNITS = { "": "Aantal", "%": "Percentage", "€": "Euro", min: "Minuten", s: "Seconden" } as const;
const unit = z.enum(["", "%", "€", "min", "s"]).default("");

const base = { id: z.string().min(1).max(40), title: str(160).default(""), hidden: z.boolean().default(false), assigneeId: z.string().max(40).nullable().default(null), source: sourceSchema };

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("cover"), data: z.object({ subtitle: str(300).default("") }) }),
  z.object({ ...base, type: z.literal("heading"), data: z.object({}).default({}) }),
  z.object({ ...base, type: z.literal("text"), data: z.object({ text: str(20000).default("") }) }),
  z.object({ ...base, type: z.literal("list"), data: z.object({ items: z.array(str(500)).max(50).default([]) }) }),
  z.object({ ...base, type: z.literal("kpis"), data: z.object({
    items: z.array(z.object({ label: str(80), value: num, previous: num, target: num.default(null), unit })).max(12).default([]),
  }) }),
  z.object({ ...base, type: z.enum(["line", "bar"]), data: z.object({
    labels: z.array(str(40)).max(36).default([]),
    series: z.array(z.object({ label: str(60), values: z.array(num).max(36) })).max(3).default([]),
    unit,
  }) }),
  z.object({ ...base, type: z.literal("table"), data: z.object({ columns: z.array(str(80)).max(12).default([]), rows: z.array(z.array(str(300)).max(12)).max(200).default([]) }) }),
  z.object({ ...base, type: z.literal("goal"), data: z.object({ label: str(120).default(""), current: num.default(null), target: num.default(null), unit }) }),
  z.object({ ...base, type: z.literal("image"), data: z.object({ fileId: z.string().max(40).nullable().default(null), caption: str(300).default(""), screenshot: z.boolean().default(false) }) }),
  z.object({ ...base, type: z.literal("work"), data: z.object({
    tasks: z.array(z.object({ title: str(300), date: z.string().max(20), by: str(120).nullable() })).max(200).default([]),
    hours: z.array(z.object({ label: str(120), minutes: z.number().int().min(0) })).max(50).default([]),
    note: str(5000).default(""),
  }) }),
]);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block["type"];
export const blocksSchema = z.array(blockSchema).max(80);

/** Wat de bouwer aanbiedt (§18.2). Logo's en titel zitten in het voorblad; vergelijking met vorige periode in de KPI-kaarten. */
export const BLOCK_TYPES: Record<BlockType, { label: string; description: string }> = {
  cover: { label: "Voorblad", description: "Titel, klant, periode, klantlogo en De Leo Media-logo." },
  heading: { label: "Tussenkop", description: "Hoofdstuktitel." },
  text: { label: "Tekstblok", description: "Samenvatting, resultaten, conclusies of vrije tekst." },
  list: { label: "Lijst", description: "Actiepunten, aanbevelingen of planning voor volgende maand." },
  kpis: { label: "KPI-kaarten", description: "Kerncijfers met vergelijking met de vorige periode en doel." },
  line: { label: "Lijngrafiek", description: "Ontwikkeling over tijd, tot 3 reeksen." },
  bar: { label: "Staafdiagram", description: "Vergelijking per periode of categorie, tot 3 reeksen." },
  table: { label: "Tabel", description: "Rijen en kolommen, ook via CSV-import." },
  goal: { label: "Doelstelling", description: "Doel met voortgangsbalk." },
  image: { label: "Afbeelding of screenshot", description: "PNG of JPG met bijschrift." },
  work: { label: "Uitgevoerde werkzaamheden", description: "Afgeronde taken en uren uit de Workspace, aangevuld met eigen tekst." },
};

export function emptyBlock(type: BlockType, id: string, title = ""): Block {
  const b = { id, title: title || (type === "cover" ? "" : BLOCK_TYPES[type].label), hidden: false, assigneeId: null, source: null };
  switch (type) {
    case "cover": return { ...b, type, data: { subtitle: "" } };
    case "heading": return { ...b, type, data: {} };
    case "text": return { ...b, type, data: { text: "" } };
    case "list": return { ...b, type, data: { items: [] } };
    case "kpis": return { ...b, type, data: { items: [] } };
    case "line": case "bar": return { ...b, type, data: { labels: [], series: [], unit: "" } };
    case "table": return { ...b, type, data: { columns: [], rows: [] } };
    case "goal": return { ...b, type, data: { label: "", current: null, target: null, unit: "" } };
    case "image": return { ...b, type, data: { fileId: null, caption: "", screenshot: false } };
    case "work": return { ...b, type, data: { tasks: [], hours: [], note: "" } };
  }
}

/** Heeft dit blok nog inhoud nodig? Gebruikt voor "ontbrekende input" in de planning. */
export function blockNeedsInput(b: Block): boolean {
  if (b.hidden) return false;
  switch (b.type) {
    case "cover": case "heading": return false;
    case "text": return !b.data.text.trim();
    case "list": return !b.data.items.some((i) => i.trim());
    case "kpis": return !b.data.items.length || b.data.items.some((i) => i.value == null);
    case "line": case "bar": return !b.data.labels.length || !b.data.series.some((s) => s.values.some((v) => v != null));
    case "table": return !b.data.rows.length;
    case "goal": return b.data.current == null || b.data.target == null;
    case "image": return !b.data.fileId;
    case "work": return !b.data.tasks.length && !b.data.hours.length && !b.data.note.trim();
  }
}

// ───────────────────────── Waarden ─────────────────────────

const nf = (d = 0) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d, minimumFractionDigits: 0 });
/** Waarde met eenheid. `null` → "Geen gegevens" (nooit 0, §18.4). */
export function formatValue(v: number | null | undefined, u: string = ""): string {
  if (v == null) return "Geen gegevens";
  if (u === "€") return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 }).format(v);
  if (u === "%") return `${nf(1).format(v)}%`;
  if (u === "min") return `${nf(0).format(v)} min`;
  if (u === "s") return `${nf(0).format(v)} s`;
  return nf(Math.abs(v) < 10 ? 2 : 0).format(v);
}
/** Verschil met de vorige periode in procenten (of procentpunten bij %). Alleen als beide waarden bekend zijn. */
export function delta(value: number | null, previous: number | null, u = ""): { text: string; dir: "up" | "down" | "flat" } | null {
  if (value == null || previous == null) return null;
  if (u === "%") {
    const d = value - previous;
    return { text: `${d >= 0 ? "+" : "−"}${nf(1).format(Math.abs(d))} procentpunt`, dir: d > 0 ? "up" : d < 0 ? "down" : "flat" };
  }
  if (previous === 0) return value === 0 ? { text: "gelijk", dir: "flat" } : null;
  const p = ((value - previous) / Math.abs(previous)) * 100;
  return { text: `${p >= 0 ? "+" : "−"}${nf(1).format(Math.abs(p))}%`, dir: p > 0.05 ? "up" : p < -0.05 ? "down" : "flat" };
}
export const goalPercent = (cur: number | null, target: number | null) => (cur == null || target == null || target === 0 ? null : Math.max(0, Math.min(100, (cur / target) * 100)));

/** Getal uit een Nederlandse of Engelse notatie ("1.234,5", "1,234.5", "12%", "€ 30"). Leeg of ongeldig → null. */
export function parseNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[€%\s]/g, "").replace(/[−]/g, "-");
  if (!s || s === "-" || s === "–") return null;
  const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (lc > -1) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  else if (ld > -1 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * CSV naar grafiek: eerste kolom = labels (periodes), volgende kolommen = reeksen (max. 3).
 * Lege cellen blijven leeg (null).
 */
export function csvToSeries(rows: string[][]): { labels: string[]; series: { label: string; values: (number | null)[] }[] } {
  const [head, ...body] = rows;
  if (!head || head.length < 2 || !body.length) throw new Error("De CSV heeft een kopregel en minimaal één rij met een label en een waarde nodig.");
  const cols = head.slice(1, 4);
  return {
    labels: body.map((r) => (r[0] ?? "").trim().slice(0, 40)).slice(0, 36),
    series: cols.map((label, i) => ({ label: label.trim().slice(0, 60) || `Reeks ${i + 1}`, values: body.slice(0, 36).map((r) => parseNumber(r[i + 1])) })),
  };
}

// ───────────────────────── Periodes ─────────────────────────

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));
export function periodBounds(freq: ReportFrequencyKey, anyDay: Date): { start: Date; end: Date } {
  const y = anyDay.getUTCFullYear(), m = anyDay.getUTCMonth();
  if (freq === "YEARLY") return { start: utc(y, 0, 1), end: utc(y, 11, 31) };
  if (freq === "QUARTERLY") { const q = Math.floor(m / 3) * 3; return { start: utc(y, q, 1), end: utc(y, q + 3, 0) }; }
  return { start: utc(y, m, 1), end: utc(y, m + 1, 0) };
}
export function nextPeriod(freq: ReportFrequencyKey, start: Date): Date {
  const months = freq === "YEARLY" ? 12 : freq === "QUARTERLY" ? 3 : 1;
  return utc(start.getUTCFullYear(), start.getUTCMonth() + months, 1);
}
export const previousPeriod = (freq: ReportFrequencyKey, start: Date) => periodBounds(freq, utc(start.getUTCFullYear(), start.getUTCMonth(), 0));
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** "november 2026", "Q4 2026", "2026" of "1 nov. – 15 dec. 2026". */
export function periodLabel(start: Date | string, end: Date | string): string {
  const s = new Date(start), e = new Date(end);
  const y = s.getUTCFullYear();
  const lastDay = utc(e.getUTCFullYear(), e.getUTCMonth() + 1, 0).getUTCDate();
  const fullMonths = s.getUTCDate() === 1 && e.getUTCDate() === lastDay;
  const months = (e.getUTCFullYear() - y) * 12 + e.getUTCMonth() - s.getUTCMonth() + 1;
  if (fullMonths && months === 1) return new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(s);
  if (fullMonths && months === 3 && s.getUTCMonth() % 3 === 0) return `Q${s.getUTCMonth() / 3 + 1} ${y}`;
  if (fullMonths && months === 12 && s.getUTCMonth() === 0) return String(y);
  const f = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `${f.format(s)} – ${f.format(e)}`;
}
export { iso as isoDay };

// ───────────────────────── Standaardsjablonen (§18.3) ─────────────────────────

type TplBlock = { type: BlockType; title?: string; kpis?: { label: string; unit?: "" | "%" | "€" | "min" | "s" }[]; columns?: string[] };
export const DEFAULT_REPORT_TEMPLATES: { name: string; type: ReportType; description: string; blocks: TplBlock[] }[] = [
  {
    name: "Maandrapportage online marketing", type: "marketing",
    description: "Standaard maandrapportage voor marketingklanten (masterplan §18.3).",
    blocks: [
      { type: "cover" },
      { type: "text", title: "Managementsamenvatting" },
      { type: "kpis", title: "Belangrijkste resultaten", kpis: [{ label: "Bezoekers" }, { label: "Conversies" }, { label: "Conversieratio", unit: "%" }, { label: "Advertentiekosten", unit: "€" }] },
      { type: "line", title: "Websiteverkeer" },
      { type: "kpis", title: "SEO-prestaties", kpis: [{ label: "Organische klikken" }, { label: "Vertoningen" }, { label: "Gemiddelde positie" }] },
      { type: "kpis", title: "Socialmediaprestaties", kpis: [{ label: "Bereik" }, { label: "Interacties" }, { label: "Volgers" }] },
      { type: "kpis", title: "Advertentieresultaten", kpis: [{ label: "Kosten", unit: "€" }, { label: "Klikken" }, { label: "Conversies" }, { label: "Kosten per conversie", unit: "€" }] },
      { type: "work", title: "Uitgevoerde werkzaamheden" },
      { type: "text", title: "Conclusies" },
      { type: "list", title: "Aanbevelingen" },
      { type: "list", title: "Planning komende maand" },
    ],
  },
  {
    name: "SEO-rapportage", type: "seo", description: "Zichtbaarheid in Google en AI-zoekmachines.",
    blocks: [
      { type: "cover" }, { type: "text", title: "Samenvatting" },
      { type: "kpis", title: "Kerncijfers", kpis: [{ label: "Organische klikken" }, { label: "Vertoningen" }, { label: "CTR", unit: "%" }, { label: "Gemiddelde positie" }] },
      { type: "line", title: "Organisch verkeer" },
      { type: "table", title: "Zoekwoordposities", columns: ["Zoekwoord", "Positie", "Vorige maand", "Zoekvolume"] },
      { type: "work", title: "Uitgevoerde werkzaamheden" }, { type: "list", title: "Aanbevelingen" }, { type: "list", title: "Planning komende maand" },
    ],
  },
  {
    name: "Advertisingrapportage", type: "advertising", description: "Resultaten van Google Ads en Meta Ads.",
    blocks: [
      { type: "cover" }, { type: "text", title: "Samenvatting" },
      { type: "kpis", title: "Resultaten", kpis: [{ label: "Kosten", unit: "€" }, { label: "Vertoningen" }, { label: "Klikken" }, { label: "Conversies" }, { label: "Kosten per conversie", unit: "€" }, { label: "ROAS" }] },
      { type: "bar", title: "Kosten en conversies per kanaal" },
      { type: "table", title: "Campagnes", columns: ["Campagne", "Kosten", "Klikken", "Conversies"] },
      { type: "goal", title: "Doelstelling" },
      { type: "text", title: "Conclusies" }, { type: "list", title: "Actiepunten" },
    ],
  },
  {
    name: "Websiteonderhoudsrapportage", type: "onderhoud", description: "Updates, back-ups, beveiliging en prestaties van de website.",
    blocks: [
      { type: "cover" },
      { type: "kpis", title: "Status", kpis: [{ label: "Uptime", unit: "%" }, { label: "Laadtijd", unit: "s" }, { label: "Updates uitgevoerd" }, { label: "Back-ups" }] },
      { type: "work", title: "Uitgevoerde werkzaamheden" }, { type: "image", title: "Screenshot" },
      { type: "list", title: "Aanbevelingen" },
    ],
  },
  {
    name: "Projectrapportage", type: "project", description: "Voortgang, opleveringen en planning van een project.",
    blocks: [
      { type: "cover" }, { type: "text", title: "Stand van zaken" }, { type: "goal", title: "Voortgang" },
      { type: "work", title: "Uitgevoerde werkzaamheden" }, { type: "list", title: "Actiepunten" }, { type: "list", title: "Planning" },
    ],
  },
  { name: "Vrije rapportage", type: "vrij", description: "Leeg sjabloon met alleen een voorblad.", blocks: [{ type: "cover" }] },
];

/** Sjabloonblokken omzetten naar lege rapportageblokken (KPI-labels en tabelkoppen blijven staan). */
export function blocksFromTemplate(tpl: TplBlock[] | Block[], makeId: () => string): Block[] {
  return tpl.map((t) => {
    if ("data" in t && "id" in t) {
      const parsed = blockSchema.safeParse({ ...t, id: makeId() });
      return parsed.success ? parsed.data : emptyBlock(t.type, makeId(), t.title);
    }
    const tb = t as TplBlock;
    const b = emptyBlock(tb.type, makeId(), tb.title);
    if (b.type === "kpis" && tb.kpis) b.data.items = tb.kpis.map((k) => ({ label: k.label, value: null, previous: null, target: null, unit: k.unit ?? "" }));
    if (b.type === "table" && tb.columns) b.data.columns = tb.columns;
    return b;
  });
}

/** Sjabloon bewaren uit een rapportage: structuur blijft, ingevulde cijfers en teksten niet. */
export function stripForTemplate(blocks: Block[]): Block[] {
  return blocks.map((b) => {
    const e = emptyBlock(b.type, b.id, b.title);
    if (b.type === "kpis" && e.type === "kpis") e.data.items = b.data.items.map((k) => ({ ...k, value: null, previous: null }));
    if (b.type === "table" && e.type === "table") e.data.columns = b.data.columns;
    if ((b.type === "line" || b.type === "bar") && (e.type === "line" || e.type === "bar")) e.data.unit = b.data.unit;
    if (b.type === "goal" && e.type === "goal") e.data = { ...e.data, label: b.data.label, target: b.data.target, unit: b.data.unit };
    return e;
  });
}
