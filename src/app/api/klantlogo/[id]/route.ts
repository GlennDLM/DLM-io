import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";
import { clientScopeWhere } from "@/server/clients";

/** Klantlogo voor ingelogde gebruikers binnen hun klantbereik. De URL bevat een versie (?v=), dus lang cachebaar. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  const where = await clientScopeWhere(me, "klanten.bekijken");
  const c = where ? await db.client.findFirst({ where: { AND: [{ id: (await params).id }, where] }, select: { logo: true } }) : null;
  if (!c?.logo) return new Response("Niet gevonden", { status: 404 });
  return new Response(new Uint8Array(c.logo), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
