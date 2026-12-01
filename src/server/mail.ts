import "server-only";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/**
 * E-mail versturen. Met RESEND_API_KEY + MAIL_FROM via Resend; zonder provider wordt
 * niets verstuurd en tonen de beheerschermen de link om zelf te delen.
 */
export const mailConfigured = () => !!(env.RESEND_API_KEY && env.MAIL_FROM);

export async function sendMail(to: string, subject: string, text: string): Promise<{ sent: boolean }> {
  if (!mailConfigured()) return { sent: false };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text }),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false };
  }
}

/**
 * Absolute link voor deellinks die een INGELOGDE beheerder aanmaakt: gebruikt het adres waarop
 * de app nu wordt bezocht (zodat preview- en productie-URL's kloppen); valt terug op APP_URL.
 * Gebruik voor links uit niet-ingelogde verzoeken (wachtwoord vergeten) altijd fixedUrl():
 * anders kan een aanvaller via een vervalste Host-header een link naar zijn eigen domein laten mailen.
 */
export async function absoluteUrl(path: string) {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
      return new URL(path, `${proto}://${host}`).toString();
    }
  } catch { /* buiten een verzoek */ }
  return new URL(path, env.APP_URL).toString();
}

/** Link op basis van de vaste APP_URL (veilig voor e-mails vanuit niet-ingelogde verzoeken). */
export const fixedUrl = (path: string) => new URL(path, env.APP_URL).toString();
