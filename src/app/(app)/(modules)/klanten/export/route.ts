import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { CLIENT_HEALTH, CLIENT_STATUS, formatClientNumber, toCsv } from "@/lib/clients";
import { can, getCurrentUser } from "@/server/auth/current-user";
import { clientScopeWhere, filtersFromParams, filterWhere } from "@/server/clients";

const d = (x: Date | null) => (x ? x.toISOString().slice(0, 10).split("-").reverse().join("-") : "");

/** CSV-export van het klantenoverzicht, met dezelfde filters en binnen het eigen bereik. */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return new Response("Niet ingelogd", { status: 401 });
  if (!can(me, "klanten.exporteren")) return new Response("Geen rechten", { status: 403 });
  const scope = await clientScopeWhere(me, "klanten.exporteren");
  const view = await clientScopeWhere(me, "klanten.bekijken");
  if (!scope || !view) return new Response("Geen rechten", { status: 403 });

  const filters = filtersFromParams(Object.fromEntries(new URL(req.url).searchParams));
  const clients = await db.client.findMany({
    where: { AND: [...filterWhere(me.id, filters), scope, view] },
    orderBy: { name: "asc" },
    include: {
      accountManager: { select: { name: true, email: true } },
      contacts: { where: { deletedAt: null, isPrimary: true }, take: 1 },
    },
  });
  const csv = toCsv(clients.map((c) => {
    const p = c.contacts[0];
    return {
      number: formatClientNumber(c.number), name: c.name, legalName: c.legalName ?? "", status: CLIENT_STATUS[c.status].label,
      industry: c.industry ?? "", kvkNumber: c.kvkNumber ?? "", vatNumber: c.vatNumber ?? "", website: c.website ?? "", phone: c.phone ?? "",
      email: c.email ?? "", addressLine: c.addressLine ?? "", postalCode: c.postalCode ?? "", city: c.city ?? "", country: c.country,
      accountManager: c.accountManager?.email ?? c.accountManager?.name ?? "", startDate: d(c.startDate), source: c.source ?? "",
      tags: c.tags.join(", "), health: c.health ? CLIENT_HEALTH[c.health].label : "",
      contactName: p ? `${p.firstName} ${p.lastName}`.trim() : "", contactEmail: p?.email ?? "", contactPhone: p?.phone ?? "",
    };
  }));
  await writeAudit({ action: "client.export", entityType: "client", actor: me, summary: `CSV-export van ${clients.length} klanten` });
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="klanten-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
