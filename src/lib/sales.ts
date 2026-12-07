import { parseEuroToCents } from "@/lib/format";
/**
 * Sales en offertes: vaste lijsten en rekenlogica (puur, zonder database; ook in de browser bruikbaar).
 * Alle bedragen in centen, excl. btw tenzij anders vermeld.
 */

export const DEFAULT_STAGES: { name: string; kind: "OPEN" | "WON" | "LOST"; probability: number }[] = [
  { name: "Nieuwe lead", kind: "OPEN", probability: 5 },
  { name: "Eerste contact", kind: "OPEN", probability: 10 },
  { name: "Contact gelegd", kind: "OPEN", probability: 15 },
  { name: "Afspraak ingepland", kind: "OPEN", probability: 25 },
  { name: "Kennismaking geweest", kind: "OPEN", probability: 35 },
  { name: "Offerte in voorbereiding", kind: "OPEN", probability: 45 },
  { name: "Offerte verstuurd", kind: "OPEN", probability: 55 },
  { name: "Onderhandeling", kind: "OPEN", probability: 70 },
  { name: "Akkoord", kind: "WON", probability: 100 },
  { name: "Verloren of gestopt", kind: "LOST", probability: 0 },
];

export const LEAD_SOURCES = ["Website", "Telefoon", "E-mail", "Doorverwijzing", "Netwerk", "Social media", "Advertentie", "Beurs of evenement", "Bestaande klant", "Overig"];

/** Commerciële kansen bij bestaande klanten (masterplan §8.2). */
export const OPPORTUNITY_TYPES = [
  "Verouderde website", "Geen actieve SEO-dienstverlening", "Inactieve socialmediakanalen", "Ontbrekende bedrijfsfotografie",
  "Verouderde huisstijl", "Mogelijkheid voor advertising", "Aanvullende landingspagina's", "Uitbreiding hosting of onderhoud",
  "Nieuwe AI-automatiseringen", "Overig",
];

export const SERVICE_CATEGORIES = [
  "Website", "Hosting & domeinen", "SEO & GEO", "Social media", "Advertising", "Contentcreatie", "Fotografie & video",
  "Grafische vormgeving", "Drukwerk", "Drone", "AI & automatisering", "Overig",
];

export type Interval = "ONCE" | "MONTHLY" | "QUARTERLY" | "YEARLY";
export const INTERVAL_LABEL: Record<Interval, string> = { ONCE: "Eenmalig", MONTHLY: "Per maand", QUARTERLY: "Per kwartaal", YEARLY: "Per jaar" };
export const INTERVAL_SUFFIX: Record<Interval, string> = { ONCE: "", MONTHLY: " p/m", QUARTERLY: " p/kw", YEARLY: " p/j" };

export type QuoteStatusKey = "DRAFT" | "IN_REVIEW" | "APPROVED" | "SENT" | "VIEWED" | "ACCEPTED" | "REJECTED" | "EXPIRED";
export const QUOTE_STATUS: Record<QuoteStatusKey, { label: string; tone: "neutral" | "accent" | "success" | "warning" | "danger" }> = {
  DRAFT: { label: "Concept", tone: "neutral" },
  IN_REVIEW: { label: "Ter controle", tone: "warning" },
  APPROVED: { label: "Goedgekeurd", tone: "accent" },
  SENT: { label: "Verstuurd", tone: "accent" },
  VIEWED: { label: "Bekeken", tone: "accent" },
  ACCEPTED: { label: "Geaccepteerd", tone: "success" },
  REJECTED: { label: "Afgewezen", tone: "danger" },
  EXPIRED: { label: "Verlopen", tone: "neutral" },
};
/** Statussen waarin de offerte nog inhoudelijk gewijzigd mag worden. */
export const EDITABLE_QUOTE: QuoteStatusKey[] = ["DRAFT", "IN_REVIEW", "APPROVED"];

export type Tier = { fromQty: number; priceCents: number };

/** Staffelprijs: de hoogste staffel waarvan de ondergrens is bereikt, anders de basisprijs. */
export function tierPrice(baseCents: number, qty: number, tiers?: Tier[] | null): number {
  if (!tiers?.length) return baseCents;
  let price = baseCents;
  for (const t of [...tiers].sort((a, b) => a.fromQty - b.fromQty)) if (qty >= t.fromQty) price = t.priceCents;
  return price;
}

export function parseTiers(v: unknown): Tier[] {
  if (!Array.isArray(v)) return [];
  return v.filter((t): t is Tier => !!t && typeof t === "object" && Number.isFinite((t as Tier).fromQty) && Number.isInteger((t as Tier).priceCents))
    .map((t) => ({ fromQty: Number(t.fromQty), priceCents: t.priceCents })).sort((a, b) => a.fromQty - b.fromQty);
}

export type CalcLine = {
  quantity: number; unitPriceCents: number; tiers?: Tier[] | null; discountPercent?: number | null; vatRate: number;
  interval: Interval; optional?: boolean; selected?: boolean;
};

/** Regeltotaal excl. btw, afgerond op hele centen (staffel en korting toegepast). */
export function lineTotal(l: CalcLine): number {
  const unit = tierPrice(l.unitPriceCents, l.quantity, l.tiers);
  const gross = unit * l.quantity;
  return Math.round(gross * (1 - (l.discountPercent ?? 0) / 100));
}

export type IntervalTotals = { subtotal: number; vat: number; total: number; vatByRate: Record<number, number> };
export type QuoteTotals = Record<Interval, IntervalTotals> & { optionalCents: number; firstYearCents: number };

const empty = (): IntervalTotals => ({ subtotal: 0, vat: 0, total: 0, vatByRate: {} });

/**
 * Totalen per betaalfrequentie. Optionele regels tellen alleen mee als ze gekozen zijn
 * (`includeUnselected` toont het bedrag van alle optionele regels apart).
 */
export function quoteTotals(lines: CalcLine[]): QuoteTotals {
  const t = { ONCE: empty(), MONTHLY: empty(), QUARTERLY: empty(), YEARLY: empty(), optionalCents: 0, firstYearCents: 0 } as QuoteTotals;
  for (const l of lines) {
    const amount = lineTotal(l);
    if (l.optional && !l.selected) { t.optionalCents += amount; continue; }
    const bucket = t[l.interval];
    bucket.subtotal += amount;
    bucket.vatByRate[l.vatRate] = (bucket.vatByRate[l.vatRate] ?? 0) + amount;
  }
  for (const k of ["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as Interval[]) {
    const b = t[k];
    b.vat = Object.entries(b.vatByRate).reduce((s, [rate, base]) => s + Math.round((base * Number(rate)) / 100), 0);
    b.total = b.subtotal + b.vat;
  }
  t.firstYearCents = t.ONCE.subtotal + t.MONTHLY.subtotal * 12 + t.QUARTERLY.subtotal * 4 + t.YEARLY.subtotal;
  return t;
}

/** Gewogen pipelinewaarde: waarde × kans. */
export const weighted = (valueCents: number | null, probability: number) => Math.round(((valueCents ?? 0) * probability) / 100);

export const leadCode = (n: number) => `L-${String(n).padStart(4, "0")}`;
export const quoteCode = (n: number) => `O-${String(n).padStart(4, "0")}`;

/** Aantal tonen zonder overbodige decimalen: 1, 2,5, 0,25. */
export const formatQty = (q: number) => q.toLocaleString("nl-NL", { maximumFractionDigits: 2 });

/** Staffels uit tekst: één per regel, bijv. "10: 85,00" (vanaf 10 stuks € 85,00). */
export function parseTiersText(text: string): { tiers: Tier[] } | { error: string } {
  const tiers: Tier[] = [];
  for (const raw of text.split(/\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = raw.match(/^(?:vanaf\s*)?(\d+(?:[.,]\d+)?)\s*[:=]\s*(?:€\s*)?(.+)$/i);
    const cents = m ? parseEuroToCents(m[2]) : null;
    if (!m || cents === null || cents < 0) return { error: `Staffel "${raw}" klopt niet. Gebruik bijv. "10: 85,00".` };
    tiers.push({ fromQty: Number(m[1].replace(",", ".")), priceCents: cents });
  }
  return { tiers: tiers.sort((a, b) => a.fromQty - b.fromQty) };
}
export const tiersToText = (t: Tier[]) => t.map((x) => `${String(x.fromQty).replace(".", ",")}: ${(x.priceCents / 100).toFixed(2).replace(".", ",")}`).join("\n");
