"use server";

import { headers } from "next/headers";
import { UserFacingError } from "@/server/auth/guard";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { acceptQuote, acceptSchema, rejectQuote } from "@/server/quotes";

export async function acceptQuoteAction(token: string, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = acceptSchema.safeParse({
    name: fd.get("name") ?? "", role: fd.get("role") ?? undefined, agree: fd.get("agree") ?? "", optional: fd.getAll("optional").map(String),
  });
  if (!parsed.success) return { ok: false, message: "Controleer de gemarkeerde velden.", fieldErrors: zodFieldErrors(parsed.error) };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  try {
    await acceptQuote(token, parsed.data, ip);
    return { ok: true, message: "Bedankt! De offerte is geaccepteerd." };
  } catch (e) {
    if (e instanceof UserFacingError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function rejectQuoteAction(token: string, _prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const reason = String(fd.get("reason") ?? "").slice(0, 1000);
  try {
    await rejectQuote(token, reason);
    return { ok: true, message: "Je reactie is doorgegeven." };
  } catch (e) {
    if (e instanceof UserFacingError) return { ok: false, message: e.message };
    throw e;
  }
}
