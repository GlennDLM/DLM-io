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
      m("agenda", "Agenda", "calendar", "7", "Bedrijfsagenda en persoonlijke agenda."),
      m("meldingen", "Meldingen", "bell", "11", "Meldingen en @vermeldingen."),
    ],
  },
  {
    key: "commercieel",
    label: "Commercieel",
    modules: [
      m("klanten", "Klanten", "clients", "4", "Volledige klantdossiers met contactpersonen, historie en klantgezondheid."),
      m("sales", "Sales & leads", "sales", "8", "Leads, pipeline en verkoopkansen bij bestaande klanten."),
      m("offertes", "Offertes", "quote", "8", "Offertebouwer met PDF, versies en digitaal akkoord."),
      m("contracten", "Contracten", "contract", "9", "Looptijden, verlengingen, opzeggingen en terugkerende omzet."),
      m("diensten", "Diensten", "services", "8", "Diensten- en productenbibliotheek met prijzen en templates."),
    ],
  },
  {
    key: "operationeel",
    label: "Operationeel",
    modules: [
      m("projecten", "Projecten", "projects", "6", "Projecten met fases, templates en opleveringen."),
      m("taken", "Taken", "tasks", "5", "Kanban, lijst en kalender met checklists en afhankelijkheden."),
      m("planning", "Teamplanning", "planning", "7", "Capaciteit, beschikbaarheid en verlof."),
      m("uren", "Urenregistratie", "clock", "7", "Timer, handmatige invoer, urencontrole en losse uren."),
      m("support", "Support", "support", "12", "Support- en wijzigingsverzoeken van klanten."),
    ],
  },
  {
    key: "werkplekken",
    label: "Werkplekken",
    modules: [
      m("webdesign", "Webdesign & hosting", "web", "10A", "Websiteprojecten, onderhoud, hosting en domeinen."),
      m("seo", "SEO & GEO", "seo", "10B", "Audits, zoekwoorden en AI-zoekzichtbaarheid."),
      m("marketing", "Online marketing", "marketing", "10B", "Strategieën, planningen en campagnes."),
      m("advertising", "Advertising", "ads", "10E", "Campagnes, budgetten en resultaten per platform."),
      m("content", "Contentcreatie", "content", "10C", "Contentkalender, opnames en publicaties."),
      m("fotografie", "Fotografie", "camera", "10F", "Shoots, shotlists en beeldbank."),
      m("vormgeving", "Grafische vormgeving", "design", "10D", "Ontwerpopdrachten, revisies en drukwerk."),
      m("drone", "Drone", "drone", "10G", "Vluchtplanning, vergunningen, apparatuur en logboeken."),
    ],
  },
  {
    key: "bedrijfsvoering",
    label: "Bedrijfsvoering",
    modules: [
      m("financien", "Financiën", "finance", "13", "Omzet, MRR/ARR, facturatieverzoeken en winstgevendheid."),
      m("rapportages", "Rapportages", "reports", "11", "Klantrapportages bouwen en delen; managementrapportages."),
      m("team", "Team & personeel", "team", "3", "Medewerkers, functies, vakgebieden en onboarding."),
      m("kennisbank", "Kennisbank", "knowledge", "14", "Procedures, handleidingen en templates."),
      m("bestanden", "Bestanden", "files", "11", "Bestanden met versies en goedkeuringen."),
    ],
  },
  {
    key: "systeem",
    label: "Systeem",
    modules: [
      m("ai", "AI Workspace", "ai", "17", "AI-assistent binnen je eigen rechten."),
      m("automatiseringen", "Automatiseringen", "automation", "15", "Wanneer → voorwaarden → actie."),
      m("koppelingen", "Koppelingen", "integrations", "16", "Agenda, e-mail, boekhouding, advertentieplatforms."),
      m("instellingen", "Instellingen", "settings", "1", "Bedrijfsgegevens, standaarden en tools.", "beschikbaar"),
      m("beveiliging", "Beveiliging & logboek", "security", "2", "Rollen, rechten, 2FA en auditlog."),
    ],
  },
];

export const ALL_MODULES = NAV_SECTIONS.flatMap((s) => s.modules);

export function findModuleByHref(pathname: string): NavModule | undefined {
  if (pathname === "/") return ALL_MODULES.find((x) => x.href === "/");
  return ALL_MODULES.filter((x) => x.href !== "/").find((x) => pathname === x.href || pathname.startsWith(x.href + "/"));
}

/** Volledige roadmap (18 fases) – bron voor de voortgangsweergave. */
export const PHASES: { nr: number; title: string; group: string; done: boolean }[] = [
  { nr: 1, title: "Technisch fundament", group: "Basis", done: false },
  { nr: 2, title: "Authenticatie, rollen en rechten", group: "Basis", done: false },
  { nr: 3, title: "Medewerkers & persoonlijk dashboard", group: "Basis", done: false },
  { nr: 4, title: "CRM & klantdossiers", group: "CRM", done: false },
  { nr: 5, title: "Takenmanagement", group: "CRM", done: false },
  { nr: 6, title: "Projectmanagement & templates", group: "CRM", done: false },
  { nr: 7, title: "Planning & urenregistratie", group: "CRM", done: false },
  { nr: 8, title: "Diensten, sales & offertes", group: "Commercie", done: false },
  { nr: 9, title: "Contracten & klantonboarding", group: "Commercie", done: false },
  { nr: 10, title: "Vakgebied-werkplekken", group: "Werkplekken", done: false },
  { nr: 11, title: "Bestanden, communicatie, feedback & klantrapportages", group: "Werkplekken", done: false },
  { nr: 12, title: "Support & klantportaal", group: "Werkplekken", done: false },
  { nr: 13, title: "Financiën & managementrapportages", group: "Bedrijfsvoering", done: false },
  { nr: 14, title: "Personeel & kennisbank", group: "Bedrijfsvoering", done: false },
  { nr: 15, title: "Automatiseringen", group: "Intelligentie", done: false },
  { nr: 16, title: "Externe koppelingen", group: "Intelligentie", done: false },
  { nr: 17, title: "AI Workspace", group: "Intelligentie", done: false },
  { nr: 18, title: "Eindtesten & productieomgeving", group: "Livegang", done: false },
];
