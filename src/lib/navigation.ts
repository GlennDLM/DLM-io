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
  phase: string; // "1", "10A", …
  status: ModuleStatus;
  description: string;
};

export type NavSection = { key: string; label: string; modules: NavModule[] };

const m = (
  key: string, label: string, icon: IconKey, phase: string, description: string,
  status: ModuleStatus = "gepland", href = `/${key}`,
): NavModule => ({ key, label, href, icon, phase, status, description });

export const NAV_SECTIONS: NavSection[] = [
  {
    key: "algemeen",
    label: "Algemeen",
    modules: [
      m("dashboard", "Dashboard", "dashboard", "1", "Persoonlijk startscherm en bedrijfsoverzicht.", "beschikbaar", "/"),
      m("mijn-werk", "Mijn werk", "my-work", "5", "Je taken, deadlines, goedkeuringen en meldingen op één plek."),
      m("agenda", "Agenda", "calendar", "7", "Persoonlijke, team- en bedrijfsagenda."),
      m("meldingen", "Meldingen", "bell", "5", "Meldingen, @vermeldingen en notificatievoorkeuren."),
    ],
  },
  {
    key: "crm",
    label: "CRM & Sales",
    modules: [
      m("klanten", "Klanten", "clients", "4", "Volledige klantdossiers met tabbladen, klantgezondheid en klantlogboek."),
      m("contactpersonen", "Contactpersonen", "contacts", "4", "Alle contactpersonen met rol, voorkeuren en bevoegdheden."),
      m("leads", "Leads", "leads", "9", "Leaddossiers met herkomst, verwachte waarde en opvolging."),
      m("pipeline", "Salespipeline", "sales", "9", "Pipeline met aanpasbare fases en commerciële kansen."),
      m("offertes", "Offertes", "quote", "9", "Offertebouwer met PDF, versies, interne goedkeuring en digitaal akkoord."),
      m("contracten", "Contracten", "contract", "10", "Contracten, abonnementen, inbegrepen uren en verlengingen."),
      m("diensten", "Diensten", "services", "9", "Diensten- en productenbibliotheek met prijzen en templates."),
    ],
  },
  {
    key: "projectmanagement",
    label: "Projectmanagement",
    modules: [
      m("projecten", "Projecten", "projects", "6", "Projecten met fases, templates, mijlpalen en opleveringen."),
      m("taken", "Taken", "tasks", "5", "Lijst, Kanban en kalender met checklists en afhankelijkheden."),
      m("teamplanning", "Teamplanning", "planning", "7", "Capaciteit, beschikbaarheid, werkdruk en verlof."),
      m("uren", "Urenregistratie", "clock", "7", "Timer, handmatige invoer en urengoedkeuring."),
      m("losse-uren", "Losse uren & meerwerk", "extra-hours", "7", "Losse uren indienen; verwerking en facturatievoorbereiding door Arshed."),
      m("support", "Support", "support", "14", "Support- en wijzigingsverzoeken."),
      m("goedkeuringen", "Goedkeuringen", "approvals", "13", "Goedkeuringen per versie, met feedback en historie."),
    ],
  },
  {
    key: "werkplekken",
    label: "Werkplekken",
    modules: [
      m("webdesign", "Webdesign", "web", "12A", "Websiteprojecten, briefings, staging en livegang."),
      m("hosting", "Hosting & domeinen", "hosting", "12B", "Hosting-, domein- en licentie-inventaris met verlengingen."),
      m("seo", "SEO & GEO", "seo", "12C", "Audits, zoekwoorden, posities en AI-zoekzichtbaarheid."),
      m("marketing", "Online marketing", "marketing", "12D", "Strategieën, actieplannen en campagnes."),
      m("content", "Contentcreatie", "content", "12E", "Contentkalender, opnames, montage en publicaties."),
      m("advertising", "Advertising", "ads", "12F", "Campagnes, budgetten, uitgaven en resultaten."),
      m("vormgeving", "Grafische vormgeving", "design", "12G", "Ontwerpaanvragen, revisies, proefdrukken en drukwerk."),
      m("fotografie", "Fotografie & video", "camera", "12H", "Shoots, shotlists, beeldbanken en opleveringen."),
      m("drone", "Drone", "drone", "12I", "Vluchtplanning, vergunningen, apparatuur en logboeken."),
      m("ai-automatisering", "AI & automatisering", "ai", "12J", "AI-projecten, promptbibliotheek en workflows."),
    ],
  },
  {
    key: "rapportages",
    label: "Rapportages",
    modules: [
      m("rapportages", "Rapportageoverzicht", "reports", "11", "Alle klantrapportages en hun status."),
      m("rapportagebouwer", "Rapportagebouwer", "report-builder", "11", "Visuele bouwer met blokken, grafieken en live voorbeeld."),
      m("rapportagesjablonen", "Rapportagesjablonen", "templates", "11", "Herbruikbare sjablonen per rapportagetype."),
      m("rapportageplanning", "Rapportageplanning", "calendar-check", "11", "Welke rapportages wanneer gemaakt en gedeeld moeten worden."),
      m("gedeelde-rapportages", "Gedeelde rapportages", "share", "11", "Gedeelde links, PDF's en deelhistorie."),
      m("managementrapportages", "Managementrapportages", "chart-line", "15", "KPI's en managementrapportages voor de directie."),
    ],
  },
  {
    key: "bedrijfsvoering",
    label: "Bedrijfsvoering",
    modules: [
      m("financien", "Financiën", "finance", "15", "Omzet, MRR/ARR, winstgevendheid en prognoses."),
      m("facturatie", "Facturatieverzoeken", "invoice", "15", "Facturatieverzoeken van open tot betaald."),
      m("kosten", "Kosten", "costs", "15", "Kosteninventarisatie per leverancier en klant."),
      m("team", "Team", "team", "3", "Medewerkers, afdelingen, vakgebieden en teamstructuur."),
      m("personeel", "Personeel", "personnel", "16", "Verlof, onboarding, stages, evaluaties en apparatuur."),
      m("bestanden", "Bestanden", "files", "13", "Bestanden en beeldbanken met versies en rechten."),
      m("kennisbank", "Kennisbank", "knowledge", "16", "Procedures, handleidingen, notulen en templates."),
    ],
  },
  {
    key: "tools",
    label: "Tools",
    modules: [
      m("tools", "Alle tools", "toolbox", "8", "Toolsoverzicht met categorieën, favorieten en transfertool."),
    ],
  },
  {
    key: "systeem",
    label: "Systeem",
    modules: [
      m("automatiseringen", "Automatiseringen", "automation", "17", "Trigger → voorwaarden → actie, met uitvoeringslogboek."),
      m("koppelingen", "Koppelingen", "integrations", "18", "Verbindingen met agenda, e-mail, boekhouding en platforms."),
      m("rollen", "Gebruikersrollen", "roles", "2", "Rollen en rechtenmatrix per module, handeling en bereik."),
      m("instellingen", "Instellingen", "settings", "1", "Bedrijfsgegevens, standaarden en tools.", "beschikbaar"),
      m("beveiliging", "Beveiliging", "security", "2", "2FA, sessies en beveiligingsinstellingen."),
      m("auditlog", "Auditlog", "audit", "2", "Volledig, onwijzigbaar logboek van handelingen."),
      m("prullenbak", "Prullenbak", "trash", "2", "Verwijderde gegevens herstellen binnen de bewaartermijn."),
    ],
  },
];

export const ALL_MODULES = NAV_SECTIONS.flatMap((s) => s.modules);

export function findModuleByHref(pathname: string): NavModule | undefined {
  if (pathname === "/") return ALL_MODULES.find((x) => x.href === "/");
  return ALL_MODULES.filter((x) => x.href !== "/").find((x) => pathname === x.href || pathname.startsWith(x.href + "/"));
}

/** Volledige roadmap (20 fases, masterplan v2) – bron voor de voortgangsweergave. */
export const PHASES: { nr: number; title: string; group: string; done: boolean }[] = [
  { nr: 1, title: "Technisch fundament & designsysteem", group: "Basis", done: false },
  { nr: 2, title: "Authenticatie, rollen en rechten", group: "Basis", done: false },
  { nr: 3, title: "Medewerkers & persoonlijke dashboards", group: "Basis", done: false },
  { nr: 4, title: "CRM & klantdossiers", group: "Kern", done: false },
  { nr: 5, title: "Takenmanagement & communicatie", group: "Kern", done: false },
  { nr: 6, title: "Projectmanagement", group: "Kern", done: false },
  { nr: 7, title: "Planning, uren & losse uren", group: "Kern", done: false },
  { nr: 8, title: "Tools-omgeving", group: "Kern", done: false },
  { nr: 9, title: "Diensten, sales & offertes", group: "Commercie", done: false },
  { nr: 10, title: "Contracten & klantonboarding", group: "Commercie", done: false },
  { nr: 11, title: "Rapportagebouwer", group: "Commercie", done: false },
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
