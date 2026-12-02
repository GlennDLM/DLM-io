import { savePreferences } from "@/server/preferences-actions";

/**
 * Voorkeuren opslaan via een gewone POST, zodat de browser het verzoek met `keepalive`
 * kan afmaken, ook als de gebruiker direct daarna wegnavigeert.
 */
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  const r = await savePreferences(body);
  return Response.json(r, { status: r.ok ? 200 : 401 });
}
