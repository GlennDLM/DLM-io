"use server";

import { cookies } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { checkTransferPassword, passwordCookieName, passwordCookieValue, publicTransfer } from "@/server/transfers";

export async function unlockTransferAction(token: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "");
  const r = await checkTransferPassword(token, password);
  if (r === "locked") return { ok: false, message: "Te veel onjuiste pogingen. Probeer het over 15 minuten opnieuw." };
  if (r === "gone") return { ok: false, message: "Deze link is niet (meer) beschikbaar." };
  if (r === "wrong") return { ok: false, message: "Onjuist wachtwoord.", fieldErrors: { password: "Onjuist wachtwoord" } };
  const t = await publicTransfer(token);
  if (!t) return { ok: false, message: "Deze link is niet (meer) beschikbaar." };
  (await cookies()).set(passwordCookieName(t.id), passwordCookieValue(t.id), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: `/t/${token}`, maxAge: 12 * 3600,
  });
  return { ok: true, message: "" };
}
