/**
 * AWS Signature Version 4 voor S3-compatibele opslag (Cloudflare R2, AWS S3, MinIO …).
 * Bewust zonder SDK: alleen vooraf ondertekende links (presigned URLs) en ondertekende
 * verzoeken, zodat bestanden rechtstreeks tussen browser en opslag gaan.
 */
import { createHash, createHmac } from "node:crypto";

const sha256hex = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
const hmac = (key: Buffer | string, v: string) => createHmac("sha256", key).update(v).digest();

/** RFC 3986-codering zoals S3 die verwacht ("/" in het pad blijft staan). */
export function uriEncode(v: string, keepSlash = false) {
  return encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(keepSlash ? /%2F/g : /$^/, "/");
}

export type S3Config = { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };

function signingKey(secret: string, date: string, region: string) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, date), region), "s3"), "aws4_request");
}

/**
 * Vooraf ondertekende link (query-ondertekening). Werkt voor GET, PUT en DELETE.
 * `extraQuery` voor bijv. response-content-disposition.
 */
export function presignUrl(cfg: S3Config, opts: { method: "GET" | "PUT" | "DELETE" | "HEAD"; key: string; expiresIn: number; now?: Date; extraQuery?: Record<string, string>; virtualHost?: boolean }) {
  const now = opts.now ?? new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const date = amzDate.slice(0, 8);
  const ep = new URL(opts.virtualHost ? cfg.endpoint.replace("://", `://${cfg.bucket}.`) : cfg.endpoint);
  const path = opts.virtualHost ? `/${uriEncode(opts.key, true)}` : `/${uriEncode(cfg.bucket)}/${uriEncode(opts.key, true)}`;
  const scope = `${date}/${cfg.region}/s3/aws4_request`;
  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(opts.expiresIn),
    "X-Amz-SignedHeaders": "host",
    ...(opts.extraQuery ?? {}),
  };
  const canonicalQuery = Object.keys(query).sort().map((k) => `${uriEncode(k)}=${uriEncode(query[k])}`).join("&");
  const canonicalRequest = [opts.method, path, canonicalQuery, `host:${ep.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(cfg.secretAccessKey, date, cfg.region)).update(toSign).digest("hex");
  return `${ep.protocol}//${ep.host}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
