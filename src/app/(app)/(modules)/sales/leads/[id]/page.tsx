import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { db } from "@/lib/db";
import { formatClientNumber } from "@/lib/clients";
import { formatCents, formatDate, formatDateTime } from "@/lib/format";
import { QUOTE_STATUS, leadCode, quoteCode, weighted, type QuoteStatusKey } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { leadScopeWhere, leadFormOptions, stages } from "@/server/sales";
import { listQuotes } from "@/server/quotes";
import { FollowUp } from "../../pipeline/pipeline-board";
import { ActivityForm, LeadActions, StageSelect } from "./lead-detail";

const ACT_LABEL: Record<string, string> = { NOTE: "Notitie", CALL: "Telefoongesprek", EMAIL: "E-mail", MEETING: "Afspraak", SYSTEM: "Systeem" };

async function load(id: string) {
  const me = await requirePagePermission("sales.bekijken");
  const where = await leadScopeWhere(me, "sales.bekijken");
  const lead = where ? await db.lead.findFirst({
    where: { AND: [{ id, deletedAt: null }, where] },
    include: { stage: true, owner: { select: { id: true, name: true } }, client: { select: { id: true, name: true, number: true } },
      activities: { orderBy: { at: "desc" }, take: 200, include: { author: { select: { name: true } } } } },
  }) : null;
  if (!lead) notFound();
  return { me, lead };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { lead } = await load((await params).id);
  return { title: `${leadCode(lead.number)} ${lead.title}` };
}

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { me, lead } = await load(id);
  const [options, stageRows, quotes, services] = await Promise.all([
    leadFormOptions(me), stages(), can(me, "offertes.bekijken") ? listQuotes(me, { leadId: id }) : [],
    lead.serviceIds.length ? db.service.findMany({ where: { id: { in: lead.serviceIds } }, select: { id: true, name: true } }) : [],
  ]);
  const probability = lead.probability ?? lead.stage.probability;
  const canEdit = can(me, "sales.bewerken");
  const party = lead.client ? null : lead.companyName ?? lead.contactName;
  const info: [string, React.ReactNode][] = [
    ["Soort", lead.kind === "OPPORTUNITY" ? `Kans bij bestaande klant${lead.opportunityType ? ` · ${lead.opportunityType}` : ""}` : "Nieuwe lead"],
    ...(lead.client ? [["Klant", <Link key="c" href={`/klanten/${lead.client.id}`} className="text-accent hover:underline">{lead.client.name} ({formatClientNumber(lead.client.number)})</Link>] as [string, React.ReactNode]] : []),
    ...(party ? [["Bedrijf", party] as [string, React.ReactNode]] : []),
    ["Contactpersoon", lead.contactName ?? "–"],
    ["E-mail", lead.email ? <a key="e" href={`mailto:${lead.email}`} className="text-accent hover:underline">{lead.email}</a> : "–"],
    ["Telefoon", lead.phone ? <a key="p" href={`tel:${lead.phone}`} className="text-accent hover:underline">{lead.phone}</a> : "–"],
    ...(lead.website ? [["Website", <a key="w" href={lead.website} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{lead.website.replace(/^https?:\/\//, "")}</a>] as [string, React.ReactNode]] : []),
    ...(lead.city ? [["Plaats", lead.city] as [string, React.ReactNode]] : []),
    ...(lead.kvkNumber ? [["KvK", lead.kvkNumber] as [string, React.ReactNode]] : []),
    ["Herkomst", lead.source ?? "–"],
    ["Verantwoordelijke", lead.owner?.name ?? "–"],
    ["Verwachte waarde", lead.valueCents !== null ? `${formatCents(lead.valueCents)} (gewogen ${formatCents(weighted(lead.valueCents, probability))})` : "–"],
    ["Verkoopkans", `${probability}%${lead.probability === null ? " (standaard van de fase)" : ""}`],
    ["Diensten", services.length ? services.map((s) => s.name).join(", ") : "–"],
    ["Aangemaakt", formatDate(lead.createdAt)],
  ];
  return (
    <>
      <PageHeader title={lead.title} breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Leads & kansen", href: "/sales/leads" }, { label: leadCode(lead.number) }]}
        description={<span className="flex flex-wrap items-center gap-2"><span className="tabular">{leadCode(lead.number)}</span>
          <Badge tone={lead.stage.kind === "WON" ? "success" : lead.stage.kind === "LOST" ? "neutral" : "accent"}>{lead.stage.name}</Badge>
          {lead.kind === "OPPORTUNITY" && <Badge tone="content">Kans</Badge>}{lead.convertedAt && <Badge tone="success">Klant geworden</Badge>}
          {!lead.closedAt && <FollowUp date={lead.followUpAt?.toISOString().slice(0, 10) ?? null} />}</span>}
        actions={<LeadActions lead={{
          id: lead.id, kind: lead.kind, title: lead.title, companyName: lead.companyName, contactName: lead.contactName, email: lead.email, phone: lead.phone, website: lead.website,
          city: lead.city, kvkNumber: lead.kvkNumber, source: lead.source, opportunityType: lead.opportunityType, serviceIds: lead.serviceIds, description: lead.description,
          ownerId: lead.ownerId, stageId: lead.stageId, valueCents: lead.valueCents, probability: lead.probability, followUpAt: lead.followUpAt?.toISOString().slice(0, 10) ?? null,
          clientId: lead.clientId, converted: !!lead.convertedAt,
        }} options={options} canEdit={canEdit} canDelete={can(me, "sales.verwijderen")} canQuote={can(me, "offertes.aanmaken")} canConvert={canEdit && lead.kind === "LEAD" && !lead.clientId} />} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-5">
          {canEdit && <StageSelect leadId={lead.id} stageId={lead.stageId} stages={stageRows.map((s) => ({ id: s.id, name: s.name, kind: s.kind }))} />}
          {lead.lostReason && <Card className="border-border p-4 text-[13.5px]"><strong>Reden verloren/gestopt:</strong> {lead.lostReason}</Card>}
          {lead.description && <Card className="p-5"><h2 className="mb-1 text-[13px] font-semibold">Toelichting</h2><p className="whitespace-pre-wrap text-[13.5px]">{lead.description}</p></Card>}
          <Card>
            <CardHeader title="Communicatiehistorie" description="Gesprekken, e-mails, afspraken en notities." />
            <div className="px-5 pb-5">
              {canEdit && <ActivityForm leadId={lead.id} />}
              <ol className="mt-4 space-y-3" aria-label="Historie">
                {lead.activities.map((a) => (
                  <li key={a.id} className="border-l-2 border-border pl-3 text-[13.5px]">
                    <div className="text-[12px] text-muted">{ACT_LABEL[a.type]} · {formatDateTime(a.at)}{a.author ? ` · ${a.author.name}` : ""}</div>
                    <p className={a.type === "SYSTEM" ? "text-muted" : "whitespace-pre-wrap"}>{a.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </Card>
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <dl className="grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-2 text-[13.5px]">
              {info.map(([k, v]) => (<Fragment key={k}><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></Fragment>))}
            </dl>
          </Card>
          {can(me, "offertes.bekijken") && (
            <Card>
              <CardHeader title="Offertes" />
              {quotes.length === 0 ? <p className="px-5 pb-5 text-[13.5px] text-muted">Nog geen offertes.</p> : (
                <ul className="divide-y divide-border border-t border-border" aria-label="Offertes bij deze lead">
                  {quotes.map((q) => (
                    <li key={q.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-[13.5px]">
                      <Link href={`/sales/offertes/${q.id}`} className="min-w-0 truncate hover:text-accent">{quoteCode(q.number)} {q.title}</Link>
                      <Badge tone={QUOTE_STATUS[q.status as QuoteStatusKey].tone}>{QUOTE_STATUS[q.status as QuoteStatusKey].label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
