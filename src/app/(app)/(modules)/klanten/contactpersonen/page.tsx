import Link from "next/link";
import { UserRound } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { CONTACT_ROLES, DECISION_AUTHORITY } from "@/lib/clients";
import { requirePagePermission } from "@/server/auth/current-user";
import { clientScopeWhere, contactSearchWhere } from "@/server/clients";
import { ContactSearch } from "./contact-search";

export const metadata = { title: "Contactpersonen" };

const ROLE_FILTERS: Record<string, { label: string; where: object }> = {
  primair: { label: "Primair", where: { isPrimary: true } },
  financieel: { label: "Financieel", where: { isFinancial: true } },
  marketing: { label: "Marketing", where: { isMarketing: true } },
  goedkeuren: { label: "Mag goedkeuren", where: { canApprove: true } },
};

/** Alle contactpersonen van klanten binnen het eigen bereik. */
export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; rol?: string }> }) {
  const me = await requirePagePermission("klanten.bekijken");
  const { q = "", rol = "" } = await searchParams;
  const scope = (await clientScopeWhere(me, "klanten.bekijken"))!;
  const t = q.trim().slice(0, 120);
  const contains = { contains: t, mode: "insensitive" as const };
  const contacts = await db.clientContact.findMany({
    where: {
      deletedAt: null,
      client: { AND: [{ deletedAt: null }, scope] },
      ...(ROLE_FILTERS[rol]?.where ?? {}),
      ...(t ? { OR: [contactSearchWhere(t, (c) => [{ phone: c }, { client: { name: c } }]), { client: { name: contains } }] } : {}),
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    take: 500,
    include: { client: { select: { id: true, name: true } } },
  });

  return (
    <>
      <PageHeader title="Contactpersonen" description="Alle contactpersonen van je klanten, met hun rol en bevoegdheden."
        breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: "Contactpersonen" }]} />
      <ContactSearch q={t} rol={rol} roles={Object.entries(ROLE_FILTERS).map(([k, v]) => ({ key: k, label: v.label }))} />
      <Card>
        <DataTable rows={contacts} rowKey={(c) => c.id} caption="Contactpersonen"
          empty={<EmptyState icon={UserRound} title={t || rol ? "Geen contactpersonen gevonden" : "Nog geen contactpersonen"} description={t || rol ? "Pas je zoekopdracht of filter aan." : "Contactpersonen voeg je toe op de klantkaart."} />}
          columns={[
            { key: "n", header: "Naam", cell: (c) => <span><span className="block font-medium">{`${c.firstName} ${c.lastName}`.trim()}</span><span className="block text-xs text-muted">{c.jobTitle ?? ""}</span></span> },
            { key: "k", header: "Klant", cell: (c) => <Link href={`/klanten/${c.client.id}`} className="text-accent hover:underline">{c.client.name}</Link> },
            { key: "r", header: "Rol", hideOnMobile: true, cell: (c) => <span className="flex flex-wrap gap-1">{CONTACT_ROLES.filter((r) => c[r.key]).map((r) => <Badge key={r.key} tone={r.key === "isPrimary" ? "accent" : "neutral"}>{r.label}</Badge>)}{c.decisionAuthority === "DECIDES" && <Badge tone="success">{DECISION_AUTHORITY.DECIDES}</Badge>}</span> },
            { key: "e", header: "E-mail", hideOnMobile: true, cell: (c) => c.email ? <a href={`mailto:${c.email}`} className="text-accent hover:underline">{c.email}</a> : <span className="text-subtle">–</span> },
            { key: "t", header: "Telefoon", hideOnMobile: true, className: "whitespace-nowrap", cell: (c) => c.phone ? <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-accent">{c.phone}</a> : <span className="text-subtle">–</span> },
          ]} />
        {contacts.length === 500 && <p className="border-t border-border px-4 py-2.5 text-[13px] text-muted">De eerste 500 resultaten worden getoond. Verfijn je zoekopdracht.</p>}
      </Card>
    </>
  );
}
