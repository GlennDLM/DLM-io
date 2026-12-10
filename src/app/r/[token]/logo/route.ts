import { db } from "@/lib/db";
import { publicReport } from "@/server/reports";

export const dynamic = "force-dynamic";

/** Klantlogo bij een geldige deellink. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const pub = await publicReport((await params).token);
  if (!pub || pub.state !== "ok") return new Response("Niet gevonden", { status: 404 });
  const c = await db.client.findUnique({ where: { id: pub.content.client.id }, select: { logo: true } });
  if (!c?.logo) return new Response("Niet gevonden", { status: 404 });
  return new Response(new Uint8Array(c.logo), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
  });
}
