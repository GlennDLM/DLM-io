import type { IconKey } from "./icons";

/**
 * Centrale moduleregistratie. Iedere module staat hier precies één keer, met
 * de fase waarin hij gebouwd wordt. De sidebar, zoekfunctie, breadcrumbs en
 * roadmap lezen allemaal uit deze lijst.
 *
 * status "beschikbaar" = werkend gebouwd. "gepland" = nog niet gebouwd; de
 * route toont dan eerlijk dat de module in een latere fase komt.
 * Vanaf fase 2 krijgt iedere module een `permission` die server-side wordt gecontroleerd.
 */
export type ModuleStatus = "beschikbaar" | "gepland";

export type NavModule = {
  key: string;
  label: string;
  href: string;
  icon: IconKey;
  phase: string; // "1", "12A", …
  status: ModuleStatus;
  description: string;
  /** Subonderdelen: verschijnen als tabbladen/subpagina's binnen het hoofdonderdeel, niet in de sidebar. */
  children?: NavModule[];
  /** Dienst waar dit onderdeel bij hoort → vaste, gezamenlijke dienstkleur. */
  domain?: Domain;
  /** Minstens één van deze rechten is nodig om het onderdeel te zien (leeg = iedereen ingelogd). */
  permissions?: string[];
};

/** Diensten met vaste kleur: social & advertising (roze), web, AI & performance (blauw), content & branding (oranje). */
export type Domain = "social" | "web" | "content";
export const DOMAINS: Record<Domain, string> = { social: "Social & advertising", web: "Web, AI & performance", content: "Content & branding" };

const m = (
  key: string, label: string, icon: IconKey, phase: string, description: string,
  opts: { status?: ModuleStatus; href?: string; children?: NavModule[]; domain?: Domain; permissions?: string[] } = {},
): NavModule => ({ key, label, icon, phase, description, status: opts.status ?? "gepland", href: opts.href ?? `/${key}`, children: opts.children, domain: opts.domain, permissions: opts.permissions });

/**
 * Hoofdmenu: bewust klein (max. ~10 onderdelen). De volledige structuur uit
 * masterplan §33 zit eronder als subonderdelen. Standaard toont de sidebar
 * alleen wat beschikbaar is; geplande onderdelen zijn via de voorkeuren zichtbaar.
 */
export const NAV_MAIN: NavModule[] = [
  m("dashboard", "Dashboard", "dashboard", "1", "Persoonlijk startscherm en bedrijfsoverzicht.", { status: "beschikbaar", href: "/" }),
  m("mijn-werk", "Mijn werk", "my-work", "5", "Je taken, deadlines, goedkeuringen en meldingen op één plek.", { status: "beschikbaar", children: [
    m("taken", "Taken", "tasks", "5", "Lijst en kanbanbord met subtaken, checklists, reacties en terugkerende taken.", { status: "beschikbaar", permissions: ["taken.bekijken"] }),
    m("meldingen", "Meldingen", "bell", "5", "Toewijzingen, @vermeldingen, reacties en deadlines.", { status: "beschikbaar" }),
  ] }),
  m("klanten", "Klanten", "clients", "4", "Klantdossiers met contactpersonen, klantgezondheid en klantlogboek.", { status: "beschikbaar", permissions: ["klanten.bekijken"], children: [
    m("contactpersonen", "Contactpersonen", "contacts", "4", "Alle contactpersonen met rol, voorkeuren en bevoegdheden.", { status: "beschikbaar", href: "/klanten/contactpersonen", permissions: ["klanten.bekijken"] }),
    m("onboarding", "Onboarding", "onboarding", "10", "Onboardingtrajecten, intake en toegangschecklists per klant.", { status: "beschikbaar", href: "/klanten/onboarding", permissions: ["onboarding.bekijken"] }),
  ] }),
  m("sales", "Sales", "sales", "9", "Leads, pipeline, offertes, diensten en contracten.", { status: "beschikbaar", href: "/sales/pipeline", permissions: ["sales.bekijken", "offertes.bekijken", "diensten.bekijken", "contracten.bekijken"], children: [
    m("pipeline", "Salespipeline", "sales", "9", "Pipeline met aanpasbare fases en commerciële kansen.", { status: "beschikbaar", href: "/sales/pipeline", permissions: ["sales.bekijken"] }),
    m("leads", "Leads & kansen", "leads", "9", "Leaddossiers met herkomst, verwachte waarde en opvolging.", { status: "beschikbaar", href: "/sales/leads", permissions: ["sales.bekijken"] }),
    m("offertes", "Offertes", "quote", "9", "Offertebouwer met PDF, versies, interne goedkeuring en digitaal akkoord.", { status: "beschikbaar", href: "/sales/offertes", permissions: ["offertes.bekijken"] }),
    m("diensten", "Diensten", "services", "9", "Diensten- en productenbibliotheek met prijzen en templates.", { status: "beschikbaar", href: "/sales/diensten", permissions: ["diensten.bekijken"] }),
    m("contracten", "Contracten", "contract", "10", "Contracten, abonnementen, inbegrepen uren en verlengingen.", { status: "beschikbaar", href: "/sales/contracten", permissions: ["contracten.bekijken"] }),
  ] }),
  m("projecten", "Projecten", "projects", "6", "Projecten met fases, mijlpalen, opleveringen en team.", { status: "beschikbaar", permissions: ["projecten.bekijken"], children: [
    m("projecttemplates", "Projecttemplates", "templates", "6", "Fases en standaardtaken per projecttype.", { status: "beschikbaar", href: "/projecten/templates", permissions: ["projecten.bewerken"] }),
    m("bestanden", "Bestanden", "files", "13", "Bestanden en beeldbanken met versies en rechten."),
    m("goedkeuringen", "Goedkeuringen", "approvals", "13", "Goedkeuringen per versie, met feedback en historie."),
    m("support", "Support", "support", "14", "Support- en wijzigingsverzoeken."),
  ] }),
  m("planning", "Planning & uren", "planning", "7", "Uren, losse uren, agenda, teamplanning en goedkeuring.", { status: "beschikbaar", href: "/uren", permissions: ["uren.bekijken", "losse_uren.bekijken", "planning.bekijken"], children: [
    m("agenda", "Agenda", "calendar", "7", "Persoonlijke, team- en bedrijfsagenda met verlof en deadlines.", { status: "beschikbaar" }),
    m("teamplanning", "Teamplanning", "planning", "7", "Capaciteit, beschikbaarheid, werkdruk en verlof.", { status: "beschikbaar", permissions: ["planning.bekijken"] }),
    m("uren", "Urenregistratie", "clock", "7", "Timer, handmatige invoer, overzicht en goedkeuren.", { status: "beschikbaar", permissions: ["uren.bekijken"] }),
    m("losse-uren", "Losse uren & meerwerk", "extra-hours", "7", "Losse uren indienen; verwerking en facturatievoorbereiding door Arshed.", { status: "beschikbaar", permissions: ["losse_uren.bekijken"] }),
  ] }),
  m("werkplekken", "Werkplekken", "web", "12", "Werkplekken per vakgebied.", { status: "beschikbaar", permissions: ["webdesign.bekijken", "hosting.bekijken"], children: [
    m("webdesign", "Webdesign", "web", "12A", "Websites met ontwikkelstatus, briefings, sitemap, staging, onderhoud en portfolio.", { status: "beschikbaar", href: "/werkplekken/webdesign", domain: "web", permissions: ["webdesign.bekijken"] }),
    m("hosting", "Hosting & domeinen", "hosting", "12B", "Hosting-, domein-, e-mail- en licentie-inventaris met verlengingen, SSL en marge.", { status: "beschikbaar", href: "/werkplekken/hosting", domain: "web", permissions: ["hosting.bekijken"] }),
    m("seo", "SEO & GEO", "seo", "12C", "Audits, zoekwoorden, posities en AI-zoekzichtbaarheid.", { domain: "web" }),
    m("marketing", "Online marketing", "marketing", "12D", "Strategieën, actieplannen en campagnes.", { domain: "social" }),
    m("content", "Contentcreatie", "content", "12E", "Contentkalender, opnames, montage en publicaties.", { domain: "content" }),
    m("advertising", "Advertising", "ads", "12F", "Campagnes, budgetten, uitgaven en resultaten.", { domain: "social" }),
    m("vormgeving", "Grafische vormgeving", "design", "12G", "Ontwerpaanvragen, revisies, proefdrukken en drukwerk.", { domain: "content" }),
    m("fotografie", "Fotografie & video", "camera", "12H", "Shoots, shotlists, beeldbanken en opleveringen.", { domain: "content" }),
    m("drone", "Drone", "drone", "12I", "Vluchtplanning, vergunningen, apparatuur en logboeken.", { domain: "content" }),
    m("ai-automatisering", "AI & automatisering", "ai", "12J", "AI-projecten, promptbibliotheek en workflows.", { domain: "web" }),
  ] }),
  m("rapportages", "Rapportages", "reports", "11", "Klantrapportages bouwen, plannen en delen.", { status: "beschikbaar", permissions: ["rapportages.bekijken"], children: [
    m("rapportagebouwer", "Alle rapportages", "report-builder", "11", "Rapportages met visuele bouwer, live voorbeeld, goedkeuring en PDF.", { status: "beschikbaar", href: "/rapportages", permissions: ["rapportages.bekijken"] }),
    m("rapportageplanning", "Planning", "calendar-check", "11", "Welke rapportages wanneer gemaakt en gedeeld moeten worden.", { status: "beschikbaar", href: "/rapportages/planning", permissions: ["rapportages.bekijken"] }),
    m("rapportagesjablonen", "Sjablonen", "templates", "11", "Herbruikbare sjablonen per rapportagetype.", { status: "beschikbaar", href: "/rapportages/sjablonen", permissions: ["instellingen.bewerken"] }),
    m("gedeelde-rapportages", "Gedeeld", "share", "11", "Gedeelde links, PDF's en deelhistorie.", { status: "beschikbaar", href: "/rapportages/gedeeld", permissions: ["rapportages.bekijken"] }),
    m("managementrapportages", "Management", "chart-line", "15", "KPI's en managementrapportages voor de directie."),
  ] }),
  m("financien", "Financiën", "finance", "15", "Omzet, facturatieverzoeken en kosten.", { permissions: ["financien.bekijken", "omzet.bekijken"], children: [
    m("facturatie", "Facturatieverzoeken", "invoice", "15", "Facturatieverzoeken van open tot betaald."),
    m("kosten", "Kosten", "costs", "15", "Kosteninventarisatie per leverancier en klant."),
  ] }),
  m("team", "Team", "team", "3", "Collega's, functies, afdelingen en vakgebieden.", { status: "beschikbaar", children: [
    m("personeel", "Personeel", "personnel", "16", "Verlof, onboarding, stages, evaluaties en apparatuur."),
    m("kennisbank", "Kennisbank", "knowledge", "16", "Procedures, handleidingen, notulen en templates."),
  ] }),
];

/** Onderaan de sidebar: beheer. */
export const NAV_FOOTER: NavModule[] = [
  m("instellingen", "Instellingen", "settings", "1", "Bedrijfsgegevens, gebruikers, rollen en beveiliging.", {
    status: "beschikbaar",
    permissions: ["instellingen.bekijken", "gebruikers.bekijken", "rollen.bekijken", "beveiliging.bekijken", "auditlog.bekijken", "beveiligingslog.bekijken", "prullenbak.bekijken", "financien.bekijken"],
    children: [
      m("organisatie", "Organisatie", "planning", "3", "Afdelingen en vakgebieden.", { status: "beschikbaar", permissions: ["instellingen.bekijken"] }),
      m("gebruikers", "Gebruikers", "team", "2", "Gebruikers uitnodigen, rollen toekennen, blokkeren en tijdelijke toegang.", { status: "beschikbaar", permissions: ["gebruikers.bekijken"] }),
      m("rollen", "Rollen & rechten", "roles", "2", "Rollen en rechtenmatrix per onderdeel, handeling en bereik.", { status: "beschikbaar", permissions: ["rollen.bekijken"] }),
      m("beveiliging", "Beveiliging", "security", "2", "Beveiligingsbeleid en actieve sessies.", { status: "beschikbaar", permissions: ["beveiliging.bekijken"] }),
      m("auditlog", "Logboek", "audit", "2", "Onwijzigbaar logboek van wijzigingen en inlogactiviteit.", { status: "beschikbaar", permissions: ["auditlog.bekijken", "beveiligingslog.bekijken"] }),
      m("tarieven", "Tarieven", "finance", "7", "Uurtarieven en afwijkende tarieven per klant.", { status: "beschikbaar", permissions: ["financien.bekijken"] }),
      m("prullenbak", "Prullenbak", "trash", "2", "Verwijderde gegevens herstellen binnen de bewaartermijn.", { status: "beschikbaar", permissions: ["prullenbak.bekijken"] }),
      m("automatiseringen", "Automatiseringen", "automation", "17", "Trigger → voorwaarden → actie, met uitvoeringslogboek.", { permissions: ["instellingen.bewerken"] }),
      m("koppelingen", "Koppelingen", "integrations", "18", "Verbindingen met agenda, e-mail, boekhouding en platforms.", { permissions: ["koppelingen.bekijken"] }),
    ],
  }),  m("fases", "Fases", "phases", "1", "Wat er per fase is gebouwd en waar je het vindt.", { status: "beschikbaar" }),
];

/** Tools-overzicht (fase 8); externe tools zelf komen uit de database. */
export const TOOLS_MODULE = m("tools", "Alle tools", "toolbox", "8", "Toolsoverzicht met categorieën, favorieten en transfertool.", { status: "beschikbaar", permissions: ["tools.bekijken"] });

const TOP = [...NAV_MAIN, ...NAV_FOOTER];
export const ALL_MODULES: NavModule[] = [...TOP.flatMap((t) => [t, ...(t.children ?? [])]), TOOLS_MODULE];

/** Mag een gebruiker met deze rechten het onderdeel zien? */
export function canSee(mod: NavModule, allowed: (p: string) => boolean): boolean {
  return !mod.permissions?.length || mod.permissions.some(allowed);
}

/** Hoofdonderdeel waar een (sub)module onder valt. */
export function parentOf(mod: NavModule): NavModule | undefined {
  return TOP.find((t) => t.children?.some((c) => c.key === mod.key));
}

export function findModuleByHref(pathname: string): NavModule | undefined {
  if (pathname === "/") return ALL_MODULES.find((x) => x.href === "/");
  return ALL_MODULES.filter((x) => x.href !== "/").find((x) => pathname === x.href || pathname.startsWith(x.href + "/"));
}

/** Het hoofdmenu-item dat actief moet zijn voor een pad. */
export function findTopLevel(pathname: string): NavModule | undefined {
  const mod = findModuleByHref(pathname);
  if (!mod) return undefined;
  return parentOf(mod) ?? mod;
}

/** Volledige roadmap (20 fases, masterplan v2) – bron voor de voortgangsweergave. */
export const PHASES: { nr: number; title: string; group: string; done: boolean }[] = [
  { nr: 1, title: "Technisch fundament & designsysteem", group: "Basis", done: true },
  { nr: 2, title: "Authenticatie, rollen en rechten", group: "Basis", done: true },
  { nr: 3, title: "Medewerkers & persoonlijke dashboards", group: "Basis", done: true },
  { nr: 4, title: "CRM & klantdossiers", group: "Kern", done: true },
  { nr: 5, title: "Takenmanagement & communicatie", group: "Kern", done: true },
  { nr: 6, title: "Projectmanagement", group: "Kern", done: true },
  { nr: 7, title: "Planning, uren & losse uren", group: "Kern", done: true },
  { nr: 8, title: "Tools-omgeving", group: "Kern", done: true },
  { nr: 9, title: "Diensten, sales & offertes", group: "Commercie", done: true },
  { nr: 10, title: "Contracten & klantonboarding", group: "Commercie", done: true },
  { nr: 11, title: "Rapportagebouwer", group: "Commercie", done: true },
  { nr: 12, title: "Vakgebied-werkplekken", group: "Werkplekken", done: false },
  { nr: 13, title: "Bestanden, feedback & goedkeuringen", group: "Werkplekken", done: false },
  { nr: 14, title: "Support & klantportaal", group: "Werkplekken", done: false },
  { nr: 15, title: "Financiën & managementdashboard", group: "Bedrijfsvoering", done: false },
  { nr: 16, title: "Personeel & kennisbank", group: "Bedrijfsvoering", done: false },
  { nr: 17, title: "Automatiseringen", group: "Intelligentie", done: false },
  { nr: 18, title: "Externe koppelingen", group: "Intelligentie", done: false },
  { nr: 19, title: "AI Workspace", group: "Intelligentie", done: false },
  { nr: 20, title: "Optimalisatie & productie", group: "Livegang", done: false },
];
