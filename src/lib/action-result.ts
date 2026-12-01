/**
 * Uniform antwoord van iedere server action. Formulieren tonen hiermee
 * veldfouten, een algemene foutmelding of een succesmelding.
 */
export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export const initialActionState: ActionResult = { ok: false, message: "" };

import type { ZodError } from "zod";
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
