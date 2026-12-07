import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";
import { contractScopeWhere } from "@/server/contracts";
import { presignDownload, storageMode } from "@/server/storage";

export const dynamic = "force-dynamic";

/** Download van een contractdocument: alleen met leesrecht op het contract, via een kortlevende link. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await params;
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  const where = await contractScopeWhere(me, "contracten.bekijken");
  const c = where ? await db.contract.findFirst({ where: { AND: [{ id, deletedAt: null }, where] }, select: { id: true } }) : null;
  const f = c ? await db.storedFile.findFirst({ where: { id: fileId, contractId: c.id, deletedAt: null, uploadedAt: { not: null } } }) : null;
  if (!f) return new Response("Document niet gevonden", { status: 404 });
  if (storageMode() === "none") return new Response("Bestandsopslag is niet ingesteld", { status: 503 });
  return Response.redirect(new URL(presignDownload(f.storageKey, f.name, f.contentType), _req.url), 302);
}
