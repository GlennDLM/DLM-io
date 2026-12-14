/**
 * Rechtencatalogus – één bron voor de hele applicatie.
 *
 * Een recht is "<onderdeel>.<handeling>", bijv. "klanten.bewerken", met een bereik:
 *   alles > vakgebied > team > toegewezen > eigen
 * Rollen zijn verzamelingen rechten (opgeslagen in de database, instelbaar zonder code).
 * Iedere serveractie en pagina controleert rechten server-side via requirePermission().
 *
 * Fase 2 gebruikt de rechten voor gebruikers, rollen, instellingen, tools, beveiliging,
 * auditlog en prullenbak. De overige onderdelen zijn al gedefinieerd zodat rollen compleet
 * zijn; het bereik wordt toegepast zodra die modules worden gebouwd.
 */

export const ACTIONS = {
  bekijken: "Bekijken",
  aanmaken: "Aanmaken",
  bewerken: "Bewerken",
  verwijderen: "Verwijderen",
  herstellen: "Herstellen",
  exporteren: "Exporteren",
  toewijzen: "Toewijzen",
  goedkeuren: "Goedkeuren",
  publiceren: "Publiceren",
} as const;
export type Action = keyof typeof ACTIONS;

export const SCOPES = {
  alles: "Volledige organisatie",
  vakgebied: "Eigen vakgebied",
  team: "Eigen team",
  toegewezen: "Toegewezen",
  eigen: "Alleen eigen",
} as const;
export type Scope = keyof typeof SCOPES;
/** Hoger getal = ruimer bereik. */
export const SCOPE_RANK: Record<Scope, number> = { eigen: 1, toegewezen: 2, team: 3, vakgebied: 4, alles: 5 };

type Group = "Commercieel" | "Uitvoering" | "Financieel" | "Organisatie" | "Systeem";
export type ModuleDef = { key: string; label: string; group: Group; actions: Action[]; scoped: boolean; sensitive?: boolean };

const ALL: Action[] = ["bekijken", "aanmaken", "bewerken", "verwijderen", "herstellen", "exporteren"];

export const PERMISSION_MODULES: ModuleDef[] = [
  { key: "klanten", label: "Klanten", group: "Commercieel", actions: [...ALL, "toewijzen"], scoped: true },
  { key: "sales", label: "Sales & leads", group: "Commercieel", actions: [...ALL, "toewijzen"], scoped: true },
  { key: "offertes", label: "Offertes", group: "Commercieel", actions: [...ALL, "goedkeuren"], scoped: true },
  { key: "diensten", label: "Diensten & producten", group: "Commercieel", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scoped: false },
  { key: "contracten", label: "Contracten", group: "Commercieel", actions: [...ALL, "goedkeuren"], scoped: true },
  { key: "onboarding", label: "Klantonboarding", group: "Commercieel", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scoped: true },
  { key: "projecten", label: "Projecten", group: "Uitvoering", actions: [...ALL, "toewijzen", "goedkeuren"], scoped: true },
  { key: "taken", label: "Taken", group: "Uitvoering", actions: [...ALL, "toewijzen", "goedkeuren"], scoped: true },
  { key: "planning", label: "Planning", group: "Uitvoering", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scoped: true },
  { key: "uren", label: "Urenregistratie", group: "Uitvoering", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen", "exporteren", "goedkeuren"], scoped: true },
  { key: "losse_uren", label: "Losse uren & meerwerk", group: "Uitvoering", actions: ["bekijken", "aanmaken", "bewerken", "goedkeuren", "exporteren"], scoped: true },
  { key: "rapportages", label: "Rapportages", group: "Uitvoering", actions: [...ALL, "goedkeuren", "publiceren"], scoped: true },
  { key: "webdesign", label: "Werkplek Webdesign (websites, briefings, sitemap, onderhoud)", group: "Uitvoering", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen", "herstellen"], scoped: true },
  { key: "hosting", label: "Werkplek Hosting & domeinen (hosting, domeinen, e-mail, licenties, verlengingen)", group: "Uitvoering", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen", "herstellen"], scoped: true },
  { key: "omzet", label: "Bedrijfsomzet", group: "Financieel", actions: ["bekijken", "exporteren"], scoped: false, sensitive: true },
  { key: "financien", label: "Facturatie & kosten", group: "Financieel", actions: ["bekijken", "aanmaken", "bewerken", "exporteren", "goedkeuren"], scoped: true, sensitive: true },
  { key: "projectbudgetten", label: "Projectbudgetten", group: "Financieel", actions: ["bekijken", "bewerken"], scoped: true, sensitive: true },
  { key: "salarissen", label: "Salaris- en personeelsgegevens", group: "Financieel", actions: ["bekijken", "bewerken"], scoped: false, sensitive: true },
  { key: "gebruikers", label: "Gebruikers & medewerkers", group: "Organisatie", actions: ["bekijken", "aanmaken", "bewerken", "toewijzen"], scoped: false },
  { key: "rollen", label: "Rollen & rechten", group: "Organisatie", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scoped: false },
  { key: "tools", label: "Tools", group: "Organisatie", actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scoped: false },
  { key: "transfers", label: "Transfertool (bestanden delen)", group: "Organisatie", actions: ["bekijken", "aanmaken", "verwijderen"], scoped: true },
  { key: "instellingen", label: "Bedrijfsinstellingen", group: "Systeem", actions: ["bekijken", "bewerken"], scoped: false },
  { key: "beveiliging", label: "Beveiliging & sessies", group: "Systeem", actions: ["bekijken", "bewerken"], scoped: false, sensitive: true },
  { key: "koppelingen", label: "Systeemkoppelingen & API-sleutels", group: "Systeem", actions: ["bekijken", "bewerken"], scoped: false, sensitive: true },
  { key: "auditlog", label: "Wijzigingslogboek", group: "Systeem", actions: ["bekijken"], scoped: false },
  { key: "beveiligingslog", label: "Beveiligingslogboek (inloggen e.d.)", group: "Systeem", actions: ["bekijken"], scoped: false, sensitive: true },
  { key: "prullenbak", label: "Prullenbak", group: "Systeem", actions: ["bekijken", "herstellen"], scoped: false },
  { key: "definitief_verwijderen", label: "Definitief verwijderen", group: "Systeem", actions: ["verwijderen"], scoped: false, sensitive: true },
];

export type Permission = `${string}.${Action}`;
export const ALL_PERMISSIONS: Permission[] = PERMISSION_MODULES.flatMap((m) => m.actions.map((a) => `${m.key}.${a}` as Permission));
export const isKnownPermission = (p: string): p is Permission => (ALL_PERMISSIONS as string[]).includes(p);
export const moduleOf = (p: string) => PERMISSION_MODULES.find((m) => p.startsWith(m.key + "."));

/** Effectieve rechten: recht → ruimste bereik. Super admin heeft alles (bypass). */
export type EffectivePermissions = { superAdmin: boolean; map: Map<string, Scope> };

export function hasPermission(eff: EffectivePermissions, permission: Permission, minScope: Scope = "eigen"): boolean {
  if (eff.superAdmin) return true;
  const s = eff.map.get(permission);
  return !!s && SCOPE_RANK[s] >= SCOPE_RANK[minScope];
}

/** Voegt rechten van meerdere rollen samen (ruimste bereik wint). */
export function mergePermissions(rows: { permission: string; scope: string }[], superAdmin: boolean): EffectivePermissions {
  const map = new Map<string, Scope>();
  for (const r of rows) {
    const scope = (r.scope in SCOPE_RANK ? r.scope : "eigen") as Scope;
    const cur = map.get(r.permission);
    if (!cur || SCOPE_RANK[scope] > SCOPE_RANK[cur]) map.set(r.permission, scope);
  }
  return { superAdmin, map };
}

/**
 * "Niemand kan rechten toekennen die hoger zijn dan de eigen rechten."
 * Geeft de rechten terug die de actor NIET mag toekennen (leeg = toegestaan).
 */
export function exceedingPermissions(actor: EffectivePermissions, wanted: { permission: string; scope: string }[]): string[] {
  if (actor.superAdmin) return [];
  return wanted
    .filter((w) => {
      const own = actor.map.get(w.permission);
      return !own || SCOPE_RANK[(w.scope as Scope) ?? "eigen"] > SCOPE_RANK[own];
    })
    .map((w) => w.permission);
}

// ───────────────────────── Standaardrollen (masterplan §4) ─────────────────────────

type Grant = Record<string, { actions: Action[] | "*"; scope?: Scope }>;
const grants = (g: Grant) =>
  Object.entries(g).flatMap(([mod, { actions, scope }]) => {
    const def = PERMISSION_MODULES.find((m) => m.key === mod);
    if (!def) throw new Error(`Onbekend onderdeel in rol: ${mod}`);
    const list = actions === "*" ? def.actions : actions.filter((a) => def.actions.includes(a));
    return list.map((a) => ({ permission: `${mod}.${a}`, scope: def.scoped ? scope ?? "alles" : "alles" }));
  });

export type RoleDef = {
  key: string; name: string; description: string; isAdditional?: boolean; requiresTwoFactor?: boolean; sortOrder: number;
  permissions: { permission: string; scope: string }[];
};

const OPERATIONEEL = ["klanten", "sales", "offertes", "diensten", "contracten", "onboarding", "projecten", "taken", "planning", "uren", "losse_uren", "rapportages", "webdesign", "hosting"];

export const SUPER_ADMIN_KEY = "super_admin";

export const DEFAULT_ROLES: RoleDef[] = [
  {
    key: SUPER_ADMIN_KEY, name: "Super admin", sortOrder: 10, requiresTwoFactor: true,
    description: "Volledige toegang, inclusief beveiliging, koppelingen en andere super admins.",
    permissions: [], // bypass in code
  },
  {
    key: "admin", name: "Admin", sortOrder: 20, requiresTwoFactor: true,
    description: "Vrijwel volledig operationeel beheer. Geen beveiligingsinstellingen, koppelingen, salarissen of definitief verwijderen.",
    permissions: grants({
      ...Object.fromEntries(OPERATIONEEL.map((k) => [k, { actions: "*" as const }])),
      omzet: { actions: "*" }, financien: { actions: "*" }, projectbudgetten: { actions: "*" },
      gebruikers: { actions: "*" }, rollen: { actions: ["bekijken", "aanmaken", "bewerken"] }, tools: { actions: "*" }, transfers: { actions: "*" },
      instellingen: { actions: "*" }, beveiliging: { actions: ["bekijken"] }, auditlog: { actions: "*" }, prullenbak: { actions: "*" },
    }),
  },
  {
    key: "financieel_beheerder", name: "Financieel beheerder", sortOrder: 30, isAdditional: true,
    description: "Aanvullende rol: facturatie, losse uren, contractbedragen en financiële rapportages.",
    permissions: grants({
      financien: { actions: "*" }, losse_uren: { actions: "*" }, contracten: { actions: ["bekijken", "exporteren"] },
      omzet: { actions: "*" }, rapportages: { actions: ["bekijken", "exporteren"] },
      offertes: { actions: ["bekijken", "exporteren"] }, diensten: { actions: ["bekijken"] },
    }),
  },
  {
    key: "teamlead", name: "Teamlead", sortOrder: 40, isAdditional: true,
    description: "Aanvullende rol: werk verdelen, uren en opleveringen goedkeuren binnen het eigen team.",
    permissions: grants({
      klanten: { actions: ["bekijken", "bewerken"], scope: "team" }, projecten: { actions: "*", scope: "team" },
      taken: { actions: "*", scope: "team" }, planning: { actions: "*", scope: "team" },
      uren: { actions: ["bekijken", "goedkeuren", "exporteren"], scope: "team" }, rapportages: { actions: ["bekijken", "bewerken", "goedkeuren"], scope: "team" },
      webdesign: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "team" },
      hosting: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "team" },
      projectbudgetten: { actions: ["bekijken"], scope: "team" }, tools: { actions: ["bekijken"] },
    }),
  },
  {
    key: "projectleider", name: "Projectleider", sortOrder: 50, isAdditional: true,
    description: "Aanvullende rol: beheer van toegewezen projecten, taken, deadlines en projectbudgetten.",
    permissions: grants({
      projecten: { actions: "*", scope: "toegewezen" }, taken: { actions: "*", scope: "toegewezen" },
      planning: { actions: ["bekijken", "bewerken"], scope: "toegewezen" }, uren: { actions: ["bekijken", "goedkeuren"], scope: "toegewezen" },
      projectbudgetten: { actions: "*", scope: "toegewezen" }, klanten: { actions: ["bekijken"], scope: "toegewezen" },
      onboarding: { actions: ["bekijken"], scope: "toegewezen" }, webdesign: { actions: ["bekijken"], scope: "toegewezen" },
      hosting: { actions: ["bekijken"], scope: "toegewezen" },
    }),
  },
  {
    key: "medewerker", name: "Medewerker", sortOrder: 60,
    description: "Eigen werkzaamheden en relevante klantdossiers. Geen omzet, salarissen of contractbedragen.",
    permissions: grants({
      klanten: { actions: ["bekijken", "bewerken"], scope: "toegewezen" }, projecten: { actions: ["bekijken"], scope: "toegewezen" },
      taken: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "toegewezen" }, planning: { actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scope: "eigen" },
      uren: { actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scope: "eigen" }, losse_uren: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "eigen" },
      rapportages: { actions: ["bekijken", "bewerken"], scope: "toegewezen" }, tools: { actions: ["bekijken"] },
      sales: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "eigen" }, diensten: { actions: ["bekijken"] },
      onboarding: { actions: ["bekijken", "bewerken"], scope: "toegewezen" },
      webdesign: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "vakgebied" },
      hosting: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "vakgebied" },
      transfers: { actions: ["bekijken", "aanmaken", "verwijderen"], scope: "eigen" },
    }),
  },
  {
    key: "stagiair", name: "Stagiair", sortOrder: 70,
    description: "Alleen toegewezen taken en projecten, onder begeleiding. Geen bedragen. Toegang met einddatum.",
    permissions: grants({
      projecten: { actions: ["bekijken"], scope: "toegewezen" }, taken: { actions: ["bekijken", "bewerken"], scope: "toegewezen" },
      uren: { actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scope: "eigen" }, planning: { actions: ["bekijken", "aanmaken", "bewerken", "verwijderen"], scope: "eigen" },
      losse_uren: { actions: ["bekijken", "aanmaken", "bewerken"], scope: "eigen" }, tools: { actions: ["bekijken"] },
    }),
  },
  {
    key: "freelancer", name: "Freelancer / extern", sortOrder: 80,
    description: "Tijdelijke toegang tot specifiek toegewezen projecten, taken en bestanden.",
    permissions: grants({
      projecten: { actions: ["bekijken"], scope: "toegewezen" }, taken: { actions: ["bekijken", "bewerken"], scope: "toegewezen" },
      uren: { actions: ["bekijken", "aanmaken"], scope: "eigen" }, planning: { actions: ["aanmaken", "bewerken", "verwijderen"], scope: "eigen" },
      losse_uren: { actions: ["bekijken", "aanmaken"], scope: "eigen" },
    }),
  },
];
