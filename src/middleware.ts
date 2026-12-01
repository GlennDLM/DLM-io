import { NextResponse, type NextRequest } from "next/server";
import { ALL_MODULES } from "@/lib/navigation";

/**
 * Centrale routepoort. Fase 1: onbekende routes krijgen een echte 404-status
 * (ook wanneer de pagina gestreamd wordt). Fase 2 voegt hier de sessiecontrole toe;
 * de definitieve rechtencontrole blijft daarnaast altijd in iedere server action / query.
 */
const KNOWN = new Set([...ALL_MODULES.map((m) => m.href), "/ontwerp"]);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = "/" + (pathname.split("/")[1] ?? "");
  const planned = ALL_MODULES.some((m) => m.href === first && m.status === "gepland");
  const nestedUnderPlanned = planned && pathname !== first;
  if (pathname === "/" || (KNOWN.has(first) && !nestedUnderPlanned)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/niet-gevonden", req.url), { status: 404 });
}

export const config = {
  // Alles behalve API, Next.js-bestanden, statische bestanden en de 404-pagina zelf
  matcher: ["/((?!api|_next|niet-gevonden|favicon.ico|.*\\..*).*)"],
};
