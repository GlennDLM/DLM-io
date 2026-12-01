import "server-only";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { FORBIDDEN_MESSAGE, ForbiddenError } from "./current-user";

/** Omhulsel voor serveracties: rechtenfout → nette melding; redirects gaan door; overige fouten gelogd. */
export async function guard<T = undefined>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ForbiddenError) return { ok: false, message: FORBIDDEN_MESSAGE };
    if (e instanceof UserFacingError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Er ging iets mis. Probeer het opnieuw." };
  }
}

/** Fout met een melding die veilig aan de gebruiker getoond kan worden. */
export class UserFacingError extends Error {}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
}

/** Alleen interne, relatieve paden toestaan als terugkeeradres (voorkomt open redirects). */
export function safeReturnPath(v: unknown): string {
  return typeof v === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(v) && !v.startsWith("/login") ? v : "/";
}
