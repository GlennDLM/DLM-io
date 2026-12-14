import { NextResponse, type NextRequest } from "next/server";
import { ALL_MODULES } from "@/lib/navigation";

/**
 * Centrale routepoort.
 * 1. Wachtwoordpoort (tijdelijk, tot fase 2): als BASIC_AUTH_USER en BASIC_AUTH_PASSWORD
 *    zijn ingesteld (online test-/productieomgeving), vraagt de browser eerst om inloggegevens.
 *    Lokaal zonder deze variabelen staat de poort uit.
 * 2. Zonder sessiecookie → doorsturen naar /login (de echte sessiecontrole gebeurt
 *    server-side; de middleware draait aan de rand en kan de database niet raadplegen).
 * 3. Onbekende routes krijgen een echte 404-status.
 * De definitieve rechtencontrole zit altijd in iedere pagina en serveractie.
 */
const KNOWN = new Set([...ALL_MODULES.map((m) => m.href), "/ontwerp", "/account", "/sales"]);
/** Pagina's die zonder ingelogde sessie bereikbaar zijn. */
const PUBLIC = ["/login", "/wachtwoord-vergeten", "/wachtwoord-herstellen", "/uitnodiging", "/setup"];
const isPublic = (p: string) => PUBLIC.some((x) => p === x || p.startsWith(x + "/"));

/** Vergelijking in constante tijd, zodat de lengte van een juiste deel niet uitlekt via de responstijd. */
function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function passesGate(req: NextRequest): boolean {
  const user = process.env.BASIC_AUTH_USER;
  const pass = process.env.BASIC_AUTH_PASSWORD;
  if (!user || !pass) return true; // poort uit (lokale ontwikkeling)
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return false;
  let decoded = "";
  try { decoded = atob(header.slice(6)); } catch { return false; }
  const i = decoded.indexOf(":");
  if (i < 0) return false;
  const okUser = safeEqual(decoded.slice(0, i), user);
  const okPass = safeEqual(decoded.slice(i + 1), pass);
  return okUser && okPass;
}

/** Host van de publieke transferlinks (bijv. transfer.deleomedia.nl), als die afwijkt van de Workspace. */
function transferHost(): string | null {
  try {
    const t = process.env.TRANSFER_URL ? new URL(process.env.TRANSFER_URL).host : null;
    const app = process.env.APP_URL ? new URL(process.env.APP_URL).host : null;
    return t && t !== app ? t : null;
  } catch { return null; }
}
/** Publieke downloadpagina's: bereikbaar voor klanten zonder account (en zonder wachtwoordpoort). */
const isTransferPath = (p: string) => p === "/t" || p.startsWith("/t/");
/** Publieke offertepagina's (bekijken, PDF, digitaal accepteren) voor klanten zonder account. */
const isQuotePath = (p: string) => p.startsWith("/o/");
/** Publieke intakepagina's (klantonboarding) voor klanten zonder account. */
const isIntakePath = (p: string) => p.startsWith("/i/");
/** Gedeelde online rapportages (§18.8) voor klanten zonder account. */
const isReportPath = (p: string) => p.startsWith("/r/");

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const th = transferHost();
  if (th && req.headers.get("host") === th) {
    // Transferdomein: alleen de downloadpagina's, verder niets van de Workspace
    if (pathname === "/") return NextResponse.rewrite(new URL("/t", req.url));
    if (isTransferPath(pathname) || pathname === "/api/storage/local") return NextResponse.next();
    return new NextResponse("Niet gevonden", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (isTransferPath(pathname) || isQuotePath(pathname) || isIntakePath(pathname) || isReportPath(pathname) || pathname.startsWith("/api/cron/")) return NextResponse.next();
  if (!passesGate(req)) {
    return new NextResponse("Toegang vereist", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="De Leo Media Workspace", charset="UTF-8"', "Cache-Control": "no-store" },
    });
  }
  const { search } = req.nextUrl;
  // Pad doorgeven aan servercomponenten (bijv. om verplichte 2FA af te dwingen)
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set("x-pathname", pathname);
  const next = () => NextResponse.next({ request: { headers: reqHeaders } });

  // API-routes controleren zelf de sessie (401 i.p.v. doorsturen naar de loginpagina)
  if (pathname.startsWith("/api/")) return next();
  if (pathname === "/niet-gevonden") return next();
  if (isPublic(pathname)) return next();
  if (!req.cookies.get("dlm_session")) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("terug", pathname + search);
    return NextResponse.redirect(url);
  }
  const first = "/" + (pathname.split("/")[1] ?? "");
  const planned = ALL_MODULES.some((m) => m.href === first && m.status === "gepland");
  const nestedUnderPlanned = planned && pathname !== first;
  const knownNested = first === "/account" || first === "/rollen" || first === "/team" || first === "/klanten" || first === "/taken" || first === "/projecten" || first === "/uren" || first === "/tools" || first === "/sales" || first === "/rapportages" || first === "/werkplekken";
  if (pathname === "/" || (KNOWN.has(first) && (!nestedUnderPlanned) && (pathname === first || knownNested))) return next();
  return NextResponse.rewrite(new URL("/niet-gevonden", req.url), { status: 404 });
}

export const config = {
  // Alle pagina's (ook /niet-gevonden, zodat de poort overal geldt). Niet: Next.js-bestanden,
  // statische bestanden (logo, iconen) en /api/health (monitoring, lekt geen gegevens).
  matcher: ["/((?!api/health|_next|favicon.ico|icon.png|apple-icon.png|.*\\..*).*)"],
};
