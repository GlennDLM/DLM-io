import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { formatClientNumber } from "@/lib/clients";
import { QUOTE_STATUS, leadCode, parseTiers, quoteCode, type Interval } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { canApproveQuotes, quoteScopeWhere } from "@/server/quotes";
import { listServices } from "@/server/services";
import { leadFormOptions } from "@/server/sales";
import { fixedUrl } from "@/server/mail";
import { QuoteBuilder } from "./quote-builder";

async function load(id: string) {
  const me = await requirePagePermission("offertes.bekijken");
  const where = await quoteScopeWhere(me, "offertes.bekijken");
  const q = where ? await db.quote.findFirst({
    where: { AND: [{ id, deletedAt: null }, where] },
    include: {
      lines: { orderBy: { sortOrder: "asc" } }, client: { select: { id: true, name: true, number: true } }, lead: { select: { id: true, number: true, title: true, companyName: true, convertedAt: true } },
      approvedBy: { select: { name: true } }, events: { orderBy: { at: "desc" }, include: { actor: { select: { name: true } } } },
      versions: { orderBy: { createdAt: "desc" }, select: { id: true, version: true, reason: true, totalCents: true, createdAt: true } },
    },
  }) : null;
  if (!q) notFound();
  return { me, q };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { q } = await load((await params).id);
  return { title: `${quoteCode(q.number)} ${q.title}` };
}

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { me, q } = await load(id);
  const [services, rates, opts] = await Promise.all([
    listServices(me, { activeOnly: true }),
    db.hourlyRate.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, cents: true } }),
    leadFormOptions(me),
  ]);
  const st = QUOTE_STATUS[q.status];
  return (
    <>
      <PageHeader title={q.title} breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Offertes", href: "/sales/offertes" }, { label: quoteCode(q.number) }]}
        description={<span className="flex flex-wrap items-center gap-2"><span className="tabular">{quoteCode(q.number)} · versie {q.version}</span><Badge tone={st.tone}>{st.label}</Badge>
          <span className="text-muted">{q.client ? `${q.client.name} (${formatClientNumber(q.client.number)})` : q.lead ? `${leadCode(q.lead.number)} ${q.lead.companyName ?? q.lead.title}` : ""}</span></span>} />
      <QuoteBuilder
        quote={{
          id: q.id, status: q.status, version: q.version, title: q.title, leadId: q.leadId, clientId: q.clientId, contactName: q.contactName, contactEmail: q.contactEmail,
          intro: q.intro, terms: q.terms, paymentTermDays: q.paymentTermDays, validUntil: q.validUntil.toISOString().slice(0, 10), ownerId: q.ownerId,
          reviewNote: q.reviewNote, approvedBy: q.approvedBy?.name ?? null, sentAt: q.sentAt?.toISOString() ?? null, viewedAt: q.viewedAt?.toISOString() ?? null,
          acceptedAt: q.acceptedAt?.toISOString() ?? null, acceptedName: q.acceptedName, acceptedRole: q.acceptedRole, rejectReason: q.rejectReason,
          publicUrl: fixedUrl(`/o/${q.token}`), lead: q.lead ? { id: q.lead.id, converted: !!q.lead.convertedAt } : null, client: q.client ? { id: q.client.id, name: q.client.name } : null,
        }}
        lines={q.lines.map((l) => ({
          key: l.id, serviceId: l.serviceId, description: l.description, details: l.details ?? "", quantity: Number(l.quantity), unit: l.unit, unitPriceCents: l.unitPriceCents,
          tiers: parseTiers(l.tiers), discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval, optional: l.optional, selected: l.selected,
        }))}
        services={services} rates={rates} staff={opts.staff}
        events={q.events.map((e) => ({ id: e.id, summary: e.summary, at: e.at.toISOString(), actor: e.actor?.name ?? null }))}
        versions={q.versions.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() }))}
        can={{ edit: can(me, "offertes.bewerken"), approve: canApproveQuotes(me), del: can(me, "offertes.verwijderen"), project: can(me, "projecten.aanmaken") || can(me, "contracten.aanmaken") || can(me, "onboarding.aanmaken") }} />
    </>
  );
}
