import "server-only";
import { lookup } from "node:dns/promises";
import https from "node:https";
import tls from "node:tls";
import { isPublicIp } from "@/lib/hosting";

export type CheckResult = {
  reachable: boolean; httpStatus: number | null; responseMs: number | null;
  sslValidTo: Date | null; sslIssuer: string | null; error: string | null;
};

const TIMEOUT = 8000;

const TLS_ERRORS: Record<string, string> = {
  CERT_HAS_EXPIRED: "SSL-certificaat is verlopen",
  ERR_TLS_CERT_ALTNAME_INVALID: "SSL-certificaat hoort niet bij dit domein",
  DEPTH_ZERO_SELF_SIGNED_CERT: "Zelfondertekend SSL-certificaat",
  SELF_SIGNED_CERT_IN_CHAIN: "Zelfondertekend SSL-certificaat in de keten",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "SSL-certificaatketen onvolledig",
  CERT_NOT_YET_VALID: "SSL-certificaat is nog niet geldig",
};

function tlsInfo(ip: string, host: string): Promise<{ validTo: Date | null; issuer: string | null; error: string | null }> {
  return new Promise((resolve) => {
    const s = tls.connect({ host: ip, port: 443, servername: host, rejectUnauthorized: false, timeout: TIMEOUT });
    const done = (r: { validTo: Date | null; issuer: string | null; error: string | null }) => { s.destroy(); resolve(r); };
    s.once("secureConnect", () => {
      const c = s.getPeerCertificate();
      const validTo = c?.valid_to ? new Date(c.valid_to) : null;
      const issuer = (c?.issuer && (c.issuer.O || c.issuer.CN)) || null;
      let error: string | null = null;
      if (!s.authorized) {
        const code = String((s.authorizationError as unknown as { code?: string })?.code ?? s.authorizationError ?? "");
        // Identiteit zelf controleren tegen de domeinnaam (we verbinden met het IP-adres)
        error = TLS_ERRORS[code] ?? `SSL-certificaat ongeldig (${code || "onbekend"})`;
      } else {
        const mismatch = tls.checkServerIdentity(host, c);
        if (mismatch) error = TLS_ERRORS.ERR_TLS_CERT_ALTNAME_INVALID;
      }
      done({ validTo: validTo && !isNaN(validTo.getTime()) ? validTo : null, issuer: issuer ? String(issuer).slice(0, 120) : null, error });
    });
    s.once("timeout", () => done({ validTo: null, issuer: null, error: "Geen antwoord op poort 443 (time-out)" }));
    s.once("error", (e: NodeJS.ErrnoException) => done({ validTo: null, issuer: null, error: e.code === "ECONNREFUSED" ? "Geen HTTPS (poort 443 gesloten)" : `Geen HTTPS-verbinding (${e.code ?? e.message})` }));
  });
}

function httpStatus(ip: string, host: string): Promise<{ status: number | null; ms: number | null }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = https.request({ host: ip, servername: host, port: 443, path: "/", method: "GET", rejectUnauthorized: false, timeout: TIMEOUT, headers: { Host: host, "User-Agent": "DLM-Workspace-controle/1.0", Accept: "text/html" } }, (res) => {
      resolve({ status: res.statusCode ?? null, ms: Date.now() - start });
      res.destroy();
    });
    req.once("timeout", () => { req.destroy(); resolve({ status: null, ms: null }); });
    req.once("error", () => resolve({ status: null, ms: null }));
    req.end();
  });
}

/**
 * Controleert een domein: DNS (alleen openbare adressen), SSL-certificaat (geldig tot, uitgever, geldigheid)
 * en of de website antwoordt (HTTP-status van de startpagina, zonder redirects te volgen).
 */
export async function checkDomain(host: string): Promise<CheckResult> {
  let ips: string[];
  try {
    ips = (await lookup(host, { all: true, verbatim: true })).map((a) => a.address);
  } catch {
    return { reachable: false, httpStatus: null, responseMs: null, sslValidTo: null, sslIssuer: null, error: "Domein wijst nergens naar (geen DNS-record)" };
  }
  if (!ips.length) return { reachable: false, httpStatus: null, responseMs: null, sslValidTo: null, sslIssuer: null, error: "Domein wijst nergens naar (geen DNS-record)" };
  if (ips.some((ip) => !isPublicIp(ip))) return { reachable: false, httpStatus: null, responseMs: null, sslValidTo: null, sslIssuer: null, error: "Domein wijst naar een intern adres; niet gecontroleerd" };
  const ip = ips.find((x) => !x.includes(":")) ?? ips[0];
  const t = await tlsInfo(ip, host);
  const h = t.validTo || !t.error ? await httpStatus(ip, host) : { status: null, ms: null };
  const reachable = h.status !== null && h.status < 500;
  const error = t.error ?? (h.status === null ? "Website antwoordt niet" : h.status >= 500 ? `Website geeft een serverfout (${h.status})` : null);
  return { reachable, httpStatus: h.status, responseMs: h.ms, sslValidTo: t.validTo, sslIssuer: t.issuer, error };
}
