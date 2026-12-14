/**
 * Werkplek Webdesign (fase 12A, masterplan §17.1): gedeelde definities voor server en client.
 * Websites zijn de bestaande websites van de klantkaart, uitgebreid met ontwikkelstatus, briefing, sitemap en onderhoud.
 */
import type { Tone } from "@/components/ui/badge";

export type WebsiteStatusKey = "PLANNED" | "BRIEFING" | "DESIGN" | "DEVELOPMENT" | "REVIEW" | "LIVE" | "OFFLINE";
export const WEBSITE_STATUS: Record<WebsiteStatusKey, { label: string; tone: Tone; description: string }> = {
  PLANNED: { label: "Gepland", tone: "neutral", description: "Afgesproken, nog niet gestart." },
  BRIEFING: { label: "Briefing", tone: "accent", description: "Wensen en uitgangspunten worden verzameld." },
  DESIGN: { label: "Ontwerp", tone: "content", description: "Ontwerp van de pagina's." },
  DEVELOPMENT: { label: "In ontwikkeling", tone: "web", description: "Bouwen op de stagingomgeving." },
  REVIEW: { label: "Ter review", tone: "warning", description: "Klant of collega controleert de staging." },
  LIVE: { label: "Live", tone: "success", description: "De website staat online." },
  OFFLINE: { label: "Offline", tone: "neutral", description: "Niet meer online of niet meer door ons beheerd." },
};
export const WEBSITE_STATUS_KEYS = Object.keys(WEBSITE_STATUS) as WebsiteStatusKey[];
/** Statussen waarin de website nog gebouwd wordt. */
export const IN_PROGRESS: WebsiteStatusKey[] = ["PLANNED", "BRIEFING", "DESIGN", "DEVELOPMENT", "REVIEW"];

export const PLATFORMS = ["WordPress", "WooCommerce", "Shopify", "Webflow", "Wix", "Maatwerk", "Anders"] as const;

export type PageStatusKey = "TODO" | "CONTENT" | "DESIGN" | "BUILD" | "REVIEW" | "DONE";
export const PAGE_STATUS: Record<PageStatusKey, { label: string; tone: Tone }> = {
  TODO: { label: "Te doen", tone: "neutral" },
  CONTENT: { label: "Content", tone: "content" },
  DESIGN: { label: "Ontwerp", tone: "accent" },
  BUILD: { label: "Bouwen", tone: "web" },
  REVIEW: { label: "Review", tone: "warning" },
  DONE: { label: "Klaar", tone: "success" },
};
export const PAGE_STATUS_KEYS = Object.keys(PAGE_STATUS) as PageStatusKey[];
/** Gewicht per paginastatus voor de ontwikkelvoortgang (0–1). */
const PAGE_WEIGHT: Record<PageStatusKey, number> = { TODO: 0, CONTENT: 0.2, DESIGN: 0.4, BUILD: 0.6, REVIEW: 0.85, DONE: 1 };

/** Ontwikkelvoortgang in procenten op basis van de sitemap; null zonder pagina's (geen verzonnen percentage). */
export function sitemapProgress(pages: { status: PageStatusKey }[]): number | null {
  if (!pages.length) return null;
  return Math.round((pages.reduce((n, p) => n + PAGE_WEIGHT[p.status], 0) / pages.length) * 100);
}

export type MaintenanceKey = "NONE" | "MONTHLY" | "QUARTERLY" | "YEARLY";
export const MAINTENANCE: Record<MaintenanceKey, string> = { NONE: "Geen onderhoud", MONTHLY: "Maandelijks", QUARTERLY: "Per kwartaal", YEARLY: "Jaarlijks" };
const MONTHS: Record<Exclude<MaintenanceKey, "NONE">, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };

/** Volgende onderhoudsdatum: x maanden na de vorige beurt (afgekapt op de laatste dag van de maand). */
export function nextMaintenance(freq: MaintenanceKey, from: Date): Date | null {
  if (freq === "NONE") return null;
  const y = from.getUTCFullYear(), m = from.getUTCMonth() + MONTHS[freq], d = from.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last)));
}

export function maintenanceState(next: Date | string | null, today: Date): "none" | "late" | "soon" | "ok" {
  if (!next) return "none";
  const n = new Date(next).getTime(), t = today.getTime();
  if (n < t) return "late";
  if (n <= t + 7 * 86_400_000) return "soon";
  return "ok";
}

export const DEFAULT_MAINTENANCE_ITEMS = [
  "Back-up gemaakt en gecontroleerd",
  "CMS, thema en plugins bijgewerkt",
  "Website na updates nagelopen (home, belangrijkste pagina's, mobiel)",
  "Contactformulieren getest",
  "SSL-certificaat geldig",
  "Laadsnelheid gecontroleerd",
  "Gebroken links en 404-fouten gecontroleerd",
  "Spam, ongebruikte gebruikers en plugins opgeruimd",
];

export const BRIEFING_FIELDS = [
  { key: "goals", label: "Doel van de website", hint: "Wat moet de website opleveren? Bijv. aanvragen, verkopen, informatie." },
  { key: "audience", label: "Doelgroep", hint: "Voor wie is de website? Wat zoeken ze?" },
  { key: "style", label: "Uitstraling en huisstijl", hint: "Kleuren, lettertypes, sfeer, bestaande huisstijl." },
  { key: "examples", label: "Voorbeelden en inspiratie", hint: "Websites die de klant mooi vindt (of juist niet), met de reden." },
  { key: "features", label: "Functionaliteiten", hint: "Bijv. formulieren, webshop, boekingen, meertaligheid, koppelingen." },
  { key: "content", label: "Teksten en beeld", hint: "Wie levert teksten, foto's en video aan, en wanneer?" },
  { key: "other", label: "Overige afspraken", hint: "Planning, budgetafspraken, randvoorwaarden." },
] as const;
export type BriefingKey = (typeof BRIEFING_FIELDS)[number]["key"];

export const domainOf = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");

/** Plaktekst → pagina's met diepte (inspringen met spaties, tabs of streepjes; max. 3 niveaus). */
export function parseSitemap(text: string): { title: string; depth: number }[] {
  const out: { title: string; depth: number }[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    if (!raw.trim()) continue;
    const m = /^((?:\t| {2}|-|\*|•)*)\s*(.*)$/.exec(raw.replace(/^(\s*)[-*•]\s+/, (_, ws: string) => ws))!;
    const indent = m[1].replace(/\t/g, "  ").replace(/[-*•]/g, "  ").length / 2;
    const title = m[2].trim().slice(0, 120);
    if (!title) continue;
    const prevDepth = out.length ? out[out.length - 1].depth : -1;
    out.push({ title, depth: Math.max(0, Math.min(2, Math.min(Math.floor(indent), prevDepth + 1))) });
  }
  return out;
}
