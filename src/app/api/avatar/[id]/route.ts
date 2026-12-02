import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";

/** Profielfoto. Alleen voor ingelogde gebruikers; de URL bevat een versie (?v=), dus lang cachebaar. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Niet ingelogd", { status: 401 });
  const u = await db.user.findUnique({ where: { id: (await params).id }, select: { avatar: true } });
  if (!u?.avatar) return new Response("Niet gevonden", { status: 404 });
  return new Response(new Uint8Array(u.avatar), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
