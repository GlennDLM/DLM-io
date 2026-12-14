import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { presignUrl, type S3Config } from "@/lib/s3-sign";

/**
 * Bestandsopslag voor de transfertool.
 *  - "s3":    S3-compatibele opslag (Cloudflare R2 aanbevolen: geen kosten voor downloadverkeer).
 *             Browser uploadt en downloadt rechtstreeks via korte, ondertekende links;
 *             bestanden gaan dus niet door de server (geen tijd- of geheugenlimieten).
 *  - "local": map .storage/ op de eigen machine, voor ontwikkeling en tests (niet op Vercel).
 *  - "none":  niet ingesteld; de transfertool toont dat eerlijk.
 */
export type StorageMode = "s3" | "local" | "none";

const s3: S3Config | null = env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
  ? { endpoint: env.S3_ENDPOINT.replace(/\/$/, ""), region: env.S3_REGION, bucket: env.S3_BUCKET, accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY }
  : null;

export function storageMode(): StorageMode {
  if (s3) return "s3";
  if (!process.env.VERCEL && env.APP_ENV !== "production") return "local";
  return "none";
}

const LOCAL_ROOT = path.join(process.cwd(), ".storage");
export const localPath = (key: string) => {
  const p = path.join(LOCAL_ROOT, key);
  if (!p.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Ongeldige sleutel");
  return p;
};

// ───────────────────────── Lokale tokens (ondertekend zoals een presigned URL) ─────────────────────────

type LocalToken = { k: string; m: "PUT" | "GET"; e: number; max?: number; n?: string; t?: string };
const sign = (payload: string) => createHmac("sha256", `${env.AUTH_SECRET}:storage`).update(payload).digest("base64url");
function makeLocalUrl(tok: LocalToken) {
  const payload = Buffer.from(JSON.stringify(tok)).toString("base64url");
  return `/api/storage/local?t=${payload}.${sign(payload)}`;
}
export function readLocalToken(raw: string | null): LocalToken | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(sign(payload)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const tok = JSON.parse(Buffer.from(payload, "base64url").toString()) as LocalToken;
    return tok.e > Date.now() ? tok : null;
  } catch { return null; }
}

// ───────────────────────── API ─────────────────────────

const disposition = (filename: string) => `attachment; filename="${filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

/** Ondertekende uploadlink (PUT) voor één bestand, 1 uur geldig. */
export async function presignUpload(key: string, size: number): Promise<{ url: string }> {
  const mode = storageMode();
  if (mode === "s3") return { url: presignUrl(s3!, { method: "PUT", key, expiresIn: 3600 }) };
  if (mode === "local") {
    await mkdir(path.dirname(localPath(key)), { recursive: true });
    return { url: makeLocalUrl({ k: key, m: "PUT", e: Date.now() + 3600_000, max: size }) };
  }
  throw new Error("Opslag is niet ingesteld");
}

/** Ondertekende downloadlink, standaard 5 minuten geldig (na wachtwoord- en geldigheidscontrole). */
export function presignDownload(key: string, filename: string, contentType: string, ttlSeconds = 300): string {
  const mode = storageMode();
  if (mode === "s3") {
    return presignUrl(s3!, { method: "GET", key, expiresIn: ttlSeconds, extraQuery: { "response-content-disposition": disposition(filename), "response-content-type": contentType || "application/octet-stream" } });
  }
  if (mode === "local") return makeLocalUrl({ k: key, m: "GET", e: Date.now() + ttlSeconds * 1000, n: filename, t: contentType });
  throw new Error("Opslag is niet ingesteld");
}

/** Bestaat het bestand en hoe groot is het? (controle na uploaden) */
export async function objectSize(key: string): Promise<number | null> {
  const mode = storageMode();
  if (mode === "s3") {
    // Zonder "identity" vraagt fetch om gzip/br. Cloudflare comprimeert dan goed comprimeerbare bestanden
    // (SVG, tekst, JSON) en meldt een andere of geen lengte, waardoor een volledige upload "onvolledig" leek.
    const res = await fetch(presignUrl(s3!, { method: "HEAD", key, expiresIn: 60 }), { method: "HEAD", headers: { "accept-encoding": "identity" } });
    if (!res.ok) return null;
    const len = res.headers.get("content-length");
    if (len !== null && !res.headers.get("content-encoding")) return Number(len);
    // Terugval: één byte opvragen; Content-Range noemt de echte totale grootte.
    const part = await fetch(presignUrl(s3!, { method: "GET", key, expiresIn: 60 }), { headers: { range: "bytes=0-0", "accept-encoding": "identity" } });
    const total = part.headers.get("content-range")?.match(/\/(\d+)$/)?.[1];
    await part.body?.cancel();
    return part.ok && total ? Number(total) : null;
  }
  if (mode === "local") {
    try { return (await stat(localPath(key))).size; } catch { return null; }
  }
  return null;
}

/** Bestanden definitief verwijderen (ontbrekende bestanden zijn geen fout). */
export async function deleteObjects(keys: string[]): Promise<void> {
  const mode = storageMode();
  for (const key of keys) {
    if (mode === "s3") {
      const res = await fetch(presignUrl(s3!, { method: "DELETE", key, expiresIn: 60 }), { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`Verwijderen mislukt (${res.status})`);
    } else if (mode === "local") {
      try { await unlink(localPath(key)); } catch { /* bestond al niet */ }
    }
  }
}

/** Bestand server-side inlezen (bijv. afbeeldingen voor een PDF). Te groot of niet gevonden → null. */
export async function readObject(key: string, maxBytes = 10 * 1024 ** 2): Promise<Uint8Array | null> {
  const mode = storageMode();
  try {
    if (mode === "s3") {
      const res = await fetch(presignUrl(s3!, { method: "GET", key, expiresIn: 60 }));
      if (!res.ok || Number(res.headers.get("content-length") ?? 0) > maxBytes) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      return buf.length > maxBytes ? null : buf;
    }
    if (mode === "local") {
      if ((await stat(localPath(key))).size > maxBytes) return null;
      return new Uint8Array(await readFile(localPath(key)));
    }
  } catch { /* niet gevonden of niet bereikbaar */ }
  return null;
}

export { disposition as contentDisposition };
