import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { env } from "@/lib/env";

/** Willekeurig token (URL-veilig). Alleen de hash wordt opgeslagen. */
export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "hex"), bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

// Argon2id met OWASP-aanbevolen parameters (19 MiB geheugen, 2 iteraties)
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
export const hashPassword = (pw: string) => hash(pw, ARGON);
export const verifyPassword = async (hashStr: string, pw: string) => {
  try { return await verify(hashStr, pw); } catch { return false; }
};
/** Dummy-hash: houdt de responstijd gelijk als een e-mailadres niet bestaat. */
let dummy: string | null = null;
export async function burnPasswordCheck(pw: string) {
  dummy ??= await hashPassword("dummy-wachtwoord-voor-gelijke-responstijd");
  await verifyPassword(dummy, pw);
}

// AES-256-GCM voor 2FA-sleutels. Sleutel afgeleid van AUTH_SECRET.
const key = () => createHash("sha256").update("dlm-totp:" + env.AUTH_SECRET).digest();
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(payload: string): string {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
