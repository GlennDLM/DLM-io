import { db } from "@/lib/db";
import { formatClientNumber, parseClientNumber } from "@/lib/clients";
import { getCurrentUser } from "@/server/auth/current-user";
import { clientScopeWhere, contactSearchWhere } from "@/server/clients";

/** Server-side zoeken voor Ctrl+K: alleen gegevens binnen de eigen rechten. */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ results: [] }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ results: [] });
  const scope = await clientScopeWhere(me, "klanten.bekijken");
  if (!scope) return Response.json({ results: [] });

  const contains = { contains: q, mode: "insensitive" as const };
  const num = parseClientNumber(q);
  const [clients, contacts] = await Promise.all([
    db.client.findMany({
      where: { AND: [{ deletedAt: null }, scope, { OR: [{ name: contains }, { legalName: contains }, { city: contains }, ...(num !== null ? [{ number: num }] : [])] }] },
      orderBy: { name: "asc" }, take: 6, select: { id: true, name: true, number: true, city: true },
    }),
    db.clientContact.findMany({
      where: { deletedAt: null, client: { AND: [{ deletedAt: null }, scope] }, ...contactSearchWhere(q) },
      orderBy: { firstName: "asc" }, take: 5, select: { id: true, firstName: true, lastName: true, jobTitle: true, client: { select: { id: true, name: true } } },
    }),
  ]);
  return Response.json({
    results: [
      ...clients.map((c) => ({ id: `client-${c.id}`, kind: "client", label: c.name, sub: `Klant · ${formatClientNumber(c.number)}${c.city ? ` · ${c.city}` : ""}`, href: `/klanten/${c.id}` })),
      ...contacts.map((c) => ({ id: `contact-${c.id}`, kind: "contact", label: `${c.firstName} ${c.lastName}`.trim(), sub: `Contactpersoon · ${c.client.name}${c.jobTitle ? ` · ${c.jobTitle}` : ""}`, href: `/klanten/${c.client.id}` })),
    ],
  }, { headers: { "Cache-Control": "no-store" } });
}
