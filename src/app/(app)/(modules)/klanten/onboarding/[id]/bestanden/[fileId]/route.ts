import { getCurrentUser } from "@/server/auth/current-user";
import { intakeFileUrl } from "@/server/onboarding";

export const dynamic = "force-dynamic";

/** Download van een door de klant aangeleverd bestand (alleen met leesrecht op het traject). */
export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  const url = await intakeFileUrl(me, fileId).catch(() => null);
  if (!url) return new Response("Bestand niet gevonden", { status: 404 });
  return Response.redirect(new URL(url, req.url), 302);
}
