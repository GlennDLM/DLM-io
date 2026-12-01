import "server-only";
import { Secret, TOTP } from "otpauth";
import QRCode from "qrcode";
import { newToken, sha256 } from "./crypto";

const make = (secretBase32: string, label = "") =>
  new TOTP({ issuer: "De Leo Media Workspace", label, algorithm: "SHA1", digits: 6, period: 30, secret: Secret.fromBase32(secretBase32) });

export const newTotpSecret = () => new Secret({ size: 20 }).base32;

/** Controleert een 6-cijferige code; staat ±1 tijdvenster (30 s) toe voor klokverschil. */
export function verifyTotp(secretBase32: string, code: string): boolean {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  return make(secretBase32).validate({ token: clean, window: 1 }) !== null;
}

export async function totpQrDataUrl(secretBase32: string, email: string) {
  const uri = make(secretBase32, email).toString();
  return { uri, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: "#0E1428", light: "#FFFFFF" } }) };
}

/** 8 herstelcodes (eenmalig te gebruiken). Teruggegeven als leesbare codes + hashes voor opslag. */
export function newRecoveryCodes() {
  const codes = Array.from({ length: 8 }, () => newToken(6).replace(/[-_]/g, "x").slice(0, 10).toUpperCase().replace(/(.{5})/, "$1-"));
  return { codes, hashes: codes.map((c) => sha256(c.replace("-", ""))) };
}
