/**
 * Tools-omgeving (masterplan §19). Externe tools staan alleen in de database; interne tools
 * zijn pagina's in de Workspace die hier één keer worden geregistreerd. Een nieuwe interne tool:
 * (1) pagina maken onder src/app/(app)/(modules)/tools/<key>/page.tsx, (2) hier toevoegen.
 * De seed maakt dan automatisch de tegel aan; beheerders bepalen zichtbaarheid en volgorde.
 */
export const TOOL_CATEGORIES = ["Bestanden", "Marketing", "Web & SEO", "Ontwerp", "Beveiliging", "Overig"];

export const INTERNAL_TOOLS: { key: string; name: string; description: string; icon: string; category: string; permission?: string }[] = [
  { key: "transfer", name: "Transfertool", description: "Grote bestanden veilig delen met klanten en externe partijen.", icon: "transfer", category: "Bestanden", permission: "transfers.bekijken" },
  { key: "utm", name: "UTM-generator", description: "Campagnelinks met UTM-parameters samenstellen.", icon: "link", category: "Marketing" },
  { key: "seo-preview", name: "SEO-preview", description: "Metatitel en -beschrijving controleren met een Google-voorbeeld.", icon: "seo", category: "Web & SEO" },
  { key: "wachtwoord", name: "Wachtwoordgenerator", description: "Sterke wachtwoorden en wachtzinnen maken (lokaal in je browser).", icon: "security", category: "Beveiliging" },
];
export const internalHref = (key: string) => `/tools/${key}`;

/** Mag een gebruiker een tool zien? Leeg = iedereen; anders minstens één rol/vakgebied gemeen. */
export function toolVisibleFor(tool: { roleIds: string[]; disciplineIds: string[] }, user: { roleIds: string[]; disciplineIds: string[]; isSuperAdmin: boolean }) {
  if (user.isSuperAdmin) return true;
  if (tool.roleIds.length && !tool.roleIds.some((r) => user.roleIds.includes(r))) return false;
  if (tool.disciplineIds.length && !tool.disciplineIds.some((d) => user.disciplineIds.includes(d))) return false;
  return true;
}

// ───────────────────────── UTM ─────────────────────────

export function buildUtmUrl(base: string, p: { source: string; medium: string; campaign: string; term?: string; content?: string }): string | null {
  let url: URL;
  try { url = new URL(/^[a-z]+:\/\//i.test(base.trim()) ? base.trim() : `https://${base.trim()}`); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const clean = (v?: string) => (v ?? "").trim().toLowerCase().replace(/\s+/g, "_");
  for (const [k, v] of [["utm_source", p.source], ["utm_medium", p.medium], ["utm_campaign", p.campaign], ["utm_term", p.term], ["utm_content", p.content]] as const) {
    if (clean(v)) url.searchParams.set(k, clean(v)); else url.searchParams.delete(k);
  }
  return url.toString();
}

// ───────────────────────── SEO ─────────────────────────

/** Ruwe pixelbreedte zoals Google die afkapt (≈ 580 px titel, ≈ 920 px beschrijving op desktop). */
export function textPixels(text: string, size: "title" | "desc"): number {
  const wide = /[MWmw@%]/g, narrow = /[iljtfI.,;:'!|() ]/g;
  const base = size === "title" ? 10.2 : 7.2;
  const w = (text.match(wide)?.length ?? 0) * base * 1.45;
  const n = (text.match(narrow)?.length ?? 0) * base * 0.45;
  const rest = text.length - (text.match(wide)?.length ?? 0) - (text.match(narrow)?.length ?? 0);
  return Math.round(w + n + rest * base);
}
export function seoCheck(title: string, desc: string) {
  const t = textPixels(title, "title"), d = textPixels(desc, "desc");
  return {
    title: { chars: title.length, pixels: t, state: !title ? "leeg" : t > 580 ? "te lang" : title.length < 30 ? "kort" : "goed" },
    desc: { chars: desc.length, pixels: d, state: !desc ? "leeg" : d > 920 ? "te lang" : desc.length < 70 ? "kort" : "goed" },
  };
}

// ───────────────────────── Wachtwoorden ─────────────────────────

const LOWER = "abcdefghijkmnopqrstuvwxyz", UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ", DIGITS = "23456789", SYMBOLS = "!@#$%&*-_=+?";
/** Wachtwoord met cryptografisch willekeurige tekens (zonder verwarrende tekens als 0/O, 1/l). */
export function generatePassword(length: number, opts: { upper: boolean; digits: boolean; symbols: boolean }, rand: (n: number) => number): string {
  const sets = [LOWER, ...(opts.upper ? [UPPER] : []), ...(opts.digits ? [DIGITS] : []), ...(opts.symbols ? [SYMBOLS] : [])];
  const all = sets.join("");
  const chars = sets.map((s) => s[rand(s.length)]); // minstens één uit iedere gekozen groep
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}
export const PASSPHRASE_WORDS = ["appel","bakker","bloem","brug","duin","eiland","fiets","gracht","haven","heide","hoorn","jas","kaas","kanaal","kast","kerk","klomp","koffie","lamp","linde","maan","markt","meeuw","molen","noord","oever","olifant","paard","polder","regen","rivier","schaap","sluis","storm","strand","tegel","toren","tulp","vlag","vogel","water","wiel","wind","winter","wolk","zee","zomer","zon","zuid","zwaan"];
export function generatePassphrase(words: number, rand: (n: number) => number): string {
  const out = Array.from({ length: words }, () => PASSPHRASE_WORDS[rand(PASSPHRASE_WORDS.length)]);
  return `${out.join("-")}-${10 + rand(90)}`;
}
