/**
 * Klantonboarding (masterplan §20): vaste lijsten, standaardtemplates en voortgang (puur, zonder database).
 */

export type ItemKind = "INFO" | "UPLOAD" | "ACCESS" | "QUESTION";
export type ItemStatus = "OPEN" | "REQUESTED" | "DELIVERED" | "APPROVED" | "REJECTED" | "NOT_NEEDED";

export const ITEM_KIND: Record<ItemKind, string> = { INFO: "Informatie", UPLOAD: "Bestanden", ACCESS: "Toegang", QUESTION: "Intakevraag" };
export const ITEM_STATUS: Record<ItemStatus, { label: string; tone: "neutral" | "accent" | "success" | "warning" | "danger" }> = {
  OPEN: { label: "Nog niet aangevraagd", tone: "neutral" },
  REQUESTED: { label: "Aangevraagd", tone: "accent" },
  DELIVERED: { label: "Aangeleverd", tone: "warning" },
  APPROVED: { label: "Gecontroleerd", tone: "success" },
  REJECTED: { label: "Afgekeurd", tone: "danger" },
  NOT_NEEDED: { label: "Niet nodig", tone: "neutral" },
};
/** Statussen die als "klaar" tellen. */
export const DONE: ItemStatus[] = ["APPROVED", "NOT_NEEDED"];

export type TemplateItem = { title: string; category: string; kind: ItemKind; instructions: string; link?: string; required?: boolean; blocksProject?: boolean };

/**
 * Standaardtemplates, opgebouwd uit de onderdelen in masterplan §20.
 * `{email}` wordt bij weergave vervangen door het algemene e-mailadres uit de bedrijfsgegevens.
 * Toegang wordt altijd verleend aan ons account; we vragen nooit om wachtwoorden.
 */
export const DEFAULT_TEMPLATES: { name: string; description: string; items: TemplateItem[] }[] = [
  {
    name: "Basis", description: "Voor iedere nieuwe klant: bedrijfsgegevens, contactpersonen en huisstijl.",
    items: [
      { title: "Bedrijfsinformatie", category: "Bedrijf", kind: "QUESTION", instructions: "Vertel kort wat jullie doen, voor wie, en wat jullie onderscheidt. Vul ook de officiële bedrijfsnaam, het KvK-nummer en het factuuradres in.", blocksProject: true },
      { title: "Contactpersonen", category: "Bedrijf", kind: "INFO", instructions: "Wie is ons vaste aanspreekpunt, wie keurt werk goed en wie ontvangt de facturen? Graag naam, functie, e-mailadres en telefoonnummer." },
      { title: "Logo's", category: "Huisstijl", kind: "UPLOAD", instructions: "Upload jullie logo, bij voorkeur als vectorbestand (SVG, AI, EPS of PDF) en daarnaast als PNG met transparante achtergrond.", blocksProject: true },
      { title: "Huisstijlrichtlijnen", category: "Huisstijl", kind: "UPLOAD", instructions: "Hebben jullie een huisstijlhandboek of brandbook? Upload het hier, of noem de kleuren (HEX-codes) en lettertypen.", required: false },
      { title: "Bedrijfsfoto's", category: "Huisstijl", kind: "UPLOAD", instructions: "Upload foto's van het team, het pand, producten of projecten die we mogen gebruiken.", required: false },
    ],
  },
  {
    name: "Website", description: "Websiteontwikkeling, onderhoud en hosting.",
    items: [
      { title: "Website-informatie", category: "Website", kind: "QUESTION", instructions: "Wat is het adres van de huidige website, wat moet de nieuwe website opleveren, en welke websites spreken jullie aan?", blocksProject: true },
      { title: "Hostingtoegang", category: "Website", kind: "ACCESS", instructions: "Maak bij jullie hostingpartij een eigen gebruiker of beheerder aan voor {email}. Lukt dat niet, noem dan de hostingpartij; we nemen contact op. Stuur nooit wachtwoorden via dit formulier." },
      { title: "Domeintoegang", category: "Website", kind: "ACCESS", instructions: "Bij welke partij is het domein geregistreerd? Geef {email} toegang tot het DNS-beheer, of laat ons weten wie het beheert." },
    ],
  },
  {
    name: "SEO en Google", description: "SEO, GEO en Google-diensten.",
    items: [
      { title: "Google Analytics", category: "Google", kind: "ACCESS", link: "https://analytics.google.com", instructions: "Ga naar Beheer → Toegangsbeheer voor het account en voeg {email} toe met de rol Bewerker." },
      { title: "Google Search Console", category: "Google", kind: "ACCESS", link: "https://search.google.com/search-console", instructions: "Open de property, ga naar Instellingen → Gebruikers en rechten en voeg {email} toe met volledige rechten." },
      { title: "Google Bedrijfsprofiel", category: "Google", kind: "ACCESS", link: "https://business.google.com", instructions: "Open het profiel, kies Profielinstellingen → Mensen en toegang en voeg {email} toe als beheerder." },
      { title: "Google Ads", category: "Google", kind: "ACCESS", link: "https://ads.google.com", instructions: "Heb je al een Google Ads-account? Stuur het klant-ID (123-456-7890); we sturen een koppelverzoek dat je kunt accepteren.", required: false },
    ],
  },
  {
    name: "Social media en advertising", description: "Socialmediabeheer en advertenties.",
    items: [
      { title: "Meta Business Manager", category: "Social media", kind: "ACCESS", link: "https://business.facebook.com/settings", instructions: "Ga naar Bedrijfsinstellingen → Partners en voeg De Leo Media toe als partner. Noem hieronder jullie Business Manager-ID.", blocksProject: true },
      { title: "Facebook", category: "Social media", kind: "ACCESS", link: "https://www.facebook.com", instructions: "Deel de pagina met ons via de Business Manager, of noem de link naar de pagina." },
      { title: "Instagram", category: "Social media", kind: "ACCESS", link: "https://business.facebook.com", instructions: "Koppel het Instagram-account aan de Business Manager en deel het met ons als partner. Noem hieronder de accountnaam." },
      { title: "LinkedIn", category: "Social media", kind: "ACCESS", link: "https://www.linkedin.com", instructions: "Voeg ons toe als paginabeheerder via Beheerdershulpmiddelen → Beheerders beheren, of noem de link naar de bedrijfspagina.", required: false },
      { title: "TikTok", category: "Social media", kind: "ACCESS", link: "https://business.tiktok.com", instructions: "Heb je een TikTok Business Center? Voeg ons toe als partner, of noem de accountnaam.", required: false },
      { title: "Overige platformen", category: "Overig", kind: "INFO", instructions: "Gebruiken jullie andere platformen (bijv. Pinterest, YouTube, een nieuwsbriefprogramma)? Noem ze hier.", required: false },
    ],
  },
];

/** Templates samenvoegen (per titel één onderdeel, het eerste wint; strengste blokkade/verplichting telt). */
export function mergeItems<T extends { title: string; required?: boolean; blocksProject?: boolean }>(lists: T[][]): T[] {
  const out = new Map<string, T>();
  for (const list of lists) for (const it of list) {
    const k = it.title.trim().toLowerCase();
    const prev = out.get(k);
    if (!prev) out.set(k, { ...it });
    else out.set(k, { ...prev, required: (prev.required ?? true) || (it.required ?? true), blocksProject: !!prev.blocksProject || !!it.blocksProject });
  }
  return [...out.values()];
}

export function onboardingProgress(items: { status: ItemStatus; required: boolean }[]) {
  const req = items.filter((i) => i.required && i.status !== "NOT_NEEDED");
  const done = req.filter((i) => DONE.includes(i.status)).length;
  return {
    done, total: req.length, percent: req.length ? Math.round((done / req.length) * 100) : 100,
    toReview: items.filter((i) => i.status === "DELIVERED").length,
    waiting: items.filter((i) => i.status === "REQUESTED" || i.status === "REJECTED" || i.status === "OPEN").length,
  };
}

/** Onderdelen die het project blokkeren zolang ze niet gecontroleerd (of niet nodig) zijn. */
export const blockingItems = <T extends { status: ItemStatus; blocksProject: boolean }>(items: T[]) =>
  items.filter((i) => i.blocksProject && !DONE.includes(i.status));

export const fillEmail = (text: string | null | undefined, email: string | null) => (text ?? "").replaceAll("{email}", email || "ons e-mailadres");

export const ONBOARDING_STATUS = {
  OPEN: { label: "Lopend", tone: "accent" }, COMPLETED: { label: "Afgerond", tone: "success" }, CANCELLED: { label: "Geannuleerd", tone: "neutral" },
} as const;

/** Een veelvoorkomende vergissing tegenhouden: wachtwoorden horen niet in het intakeformulier. */
export function looksLikePassword(text: string) {
  return /(^|[^\p{L}])(wachtwoord|password|passwd|pass|pw|ww)\s*[:=]\s*\S+/iu.test(text);
}
