import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { avatarUrl } from "@/server/team";
import { clientScopeWhere, clientTagOptions, filtersFromParams, filterWhere, PAGE_SIZE, scopeFor, staffOptions } from "@/server/clients";
import { SCOPES } from "@/lib/permissions";
import { ClientList } from "./client-list";

export const metadata = { title: "Klanten" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePagePermission("klanten.bekijken");
  const sp = await searchParams;
  const scope = (await clientScopeWhere(me, "klanten.bekijken"))!;
  const filters = filtersFromParams(sp);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const where = { AND: [...filterWhere(me.id, filters), scope] };

  const [total, all, clients, tags, staff] = await Promise.all([
    db.client.count({ where }),
    db.client.count({ where: { AND: [{ deletedAt: null }, scope] } }),
    db.client.findMany({
      where, orderBy: [{ name: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: {
        accountManager: { select: { id: true, name: true, avatarUpdatedAt: true } },
        contacts: { where: { deletedAt: null, isPrimary: true }, take: 1, select: { firstName: true, lastName: true } },
        notes: { where: { deletedAt: null, type: { in: ["CALL", "MEETING", "EMAIL"] } }, orderBy: { occurredAt: "desc" }, take: 1, select: { occurredAt: true } },
      },
    }),
    clientTagOptions(scope),
    staffOptions(),
  ]);
  const viewScope = scopeFor(me, "klanten.bekijken")!;

  return (
    <>
      <PageHeader title="Klanten" breadcrumbs={[{ label: "Klanten" }]}
        description={viewScope === "alles" ? "Alle klantdossiers op één plek." : `Je ziet klanten binnen je bereik: ${SCOPES[viewScope].toLowerCase()}.`} />
      <ClientList
        meId={me.id}
        total={total}
        allCount={all}
        page={page}
        pageSize={PAGE_SIZE}
        filters={filters}
        tags={tags}
        staff={staff}
        canCreate={can(me, "klanten.aanmaken")}
        openNew={sp.nieuw === "1" && can(me, "klanten.aanmaken")}
        canAssign={can(me, "klanten.toewijzen")}
        canExport={can(me, "klanten.exporteren")}
        rows={clients.map((c) => ({
          id: c.id, number: c.number, name: c.name, city: c.city, industry: c.industry, status: c.status, health: c.health, tags: c.tags,
          accountManager: c.accountManager ? { name: c.accountManager.name, avatar: avatarUrl(c.accountManager) } : null,
          primaryContact: c.contacts[0] ? `${c.contacts[0].firstName} ${c.contacts[0].lastName}`.trim() : null,
          lastContactAt: c.notes[0]?.occurredAt.toISOString() ?? null,
        }))}
      />
    </>
  );
}
