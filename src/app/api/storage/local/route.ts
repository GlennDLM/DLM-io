import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { contentDisposition, localPath, readLocalToken, storageMode } from "@/server/storage";

/**
 * Lokale opslag (alleen ontwikkeling/test): gedraagt zich als een vooraf ondertekende S3-link.
 * PUT schrijft het bestand (met maximale grootte), GET levert het als download.
 */
export async function PUT(req: Request) {
  if (storageMode() !== "local") return new Response("Niet beschikbaar", { status: 404 });
  const tok = readLocalToken(new URL(req.url).searchParams.get("t"));
  if (!tok || tok.m !== "PUT" || !req.body) return new Response("Ongeldige of verlopen link", { status: 403 });
  const limit = tok.max ?? 0;
  let written = 0;
  try {
    await pipeline(Readable.fromWeb(req.body as never), async function* (src) {
      for await (const c of src as AsyncIterable<Buffer>) { written += c.length; if (written > limit) throw new Error("te groot"); yield c; }
    }, createWriteStream(localPath(tok.k)));
  } catch {
    return new Response("Upload mislukt of groter dan aangekondigd", { status: 400 });
  }
  return new Response(null, { status: 200 });
}

export async function GET(req: Request) {
  if (storageMode() !== "local") return new Response("Niet beschikbaar", { status: 404 });
  const tok = readLocalToken(new URL(req.url).searchParams.get("t"));
  if (!tok || tok.m !== "GET") return new Response("Ongeldige of verlopen link", { status: 403 });
  try {
    const p = localPath(tok.k);
    const s = await stat(p);
    return new Response(Readable.toWeb(createReadStream(p)) as ReadableStream, {
      headers: { "Content-Type": tok.t || "application/octet-stream", "Content-Length": String(s.size), "Content-Disposition": contentDisposition(tok.n ?? "bestand"), "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Bestand niet gevonden", { status: 404 });
  }
}
