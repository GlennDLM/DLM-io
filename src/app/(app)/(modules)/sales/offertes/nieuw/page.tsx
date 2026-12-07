import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/lib/db";
import { leadCode } from "@/lib/sales";
import { requirePagePermission } from "@/server/auth/current-user";
import { clientScopeWhere } from "@/server/clients";
import { quoteDefaults } from "@/server/quotes";
import { leadFormOptions, listLeads } from "@/server/sales";
import { NewQuoteForm } from "./new-quote-form";

export const metadata = { title: "Nieuwe offerte" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("offertes.aanmaken");
  const sp = await searchParams;
  const [defaults, opts, leads] = await Promise.all([quoteDefaults(), leadFormOptions(me), listLeads(me, { open: "1" })]);
  const lead = sp.lead ? leads.find((l) => l.id === sp.lead) ?? null : null;
  const leadFull = lead ? await db.lead.findUnique({ where: { id: lead.id }, select: { contactName: true, email: true, title: true, clientId: true } }) : null;
  let contact: { name: string; email: string | null } | null = null;
  const clientId = sp.klant ?? leadFull?.clientId ?? "";
  if (clientId && !leadFull?.contactName) {
    const cw = await clientScopeWhere(me, "klanten.bekijken");
    const c = cw ? await db.client.findFirst({ where: { AND: [{ id: clientId, deletedAt: null }, cw] }, include: { contacts: { where: { isPrimary: true }, take: 1 } } }) : null;
    const p = c?.contacts[0];
    if (p) contact = { name: `${p.firstName} ${p.lastName}`.trim(), email: p.email };
  }
  return (
    <>
      <PageHeader title="Nieuwe offerte" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Offertes", href: "/sales/offertes" }, { label: "Nieuw" }]}
        description="Kies voor wie de offerte is. Daarna voeg je de regels toe in de offertebouwer." />
      <NewQuoteForm
        clients={opts.clients} leads={leads.filter((l) => l.kind === "LEAD" || l.client).map((l) => ({ value: l.id, label: `${leadCode(l.number)} ${l.title} – ${l.client?.name ?? l.companyName ?? l.contactName ?? ""}` }))}
        staff={opts.staff} meId={me.id}
        initial={{
          title: leadFull?.title ?? "", leadId: lead?.id ?? "", clientId, contactName: leadFull?.contactName ?? contact?.name ?? "", contactEmail: leadFull?.email ?? contact?.email ?? "",
          validUntil: defaults.validUntil, paymentTermDays: defaults.paymentTermDays, intro: defaults.intro ?? "", terms: defaults.terms ?? "",
        }} />
    </>
  );
}
