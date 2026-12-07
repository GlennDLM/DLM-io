import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, StatTile } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { CONTRACT_STATUS, contractCode, isoDate, type ContractStatusKey } from "@/lib/contracts";
import { formatCents, formatDate, formatDateLong, formatDateTime, formatMinutes } from "@/lib/format";
import { INVOICE_REQUEST_STATUS, formatInvoiceNumber } from "@/lib/hours";
import { INTERVAL_LABEL, quoteCode, type Interval } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { contractDetail, contractFormOptions } from "@/server/contracts";
import { storageMode } from "@/server/storage";
import { ContractEditor } from "./contract-editor";
import { ContractDocuments, ContractStatusActions } from "./contract-status";

export async function generateMetadata() { return { title: "Contract" }; }

const RUN_KIND: Record<string, string> = { task: "Taak", invoice: "Facturatieverzoek", renewal: "Verlengingssignaal", renew: "Verlengd", end: "Beëindigd" };

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("contracten.bekijken");
  const { id } = await params;
  const [{ contract: c, totals, hours, signal, noticePreview, today }, options] = await Promise.all([contractDetail(me, id), contractFormOptions(me)]);
  const canEdit = can(me, "contracten.bewerken");
  const status = c.status as ContractStatusKey;
  const st = CONTRACT_STATUS[status];
  const monthly = totals.MONTHLY.subtotal + Math.round(totals.QUARTERLY.subtotal / 3) + Math.round(totals.YEARLY.subtotal / 12);
  const included = c.includedHoursMonthly ? Number(c.includedHoursMonthly) : 0;
  const current = hours[hours.length - 1];
  const until = c.noticeEffectiveAt ?? c.endDate;
  return (
    <>
      <PageHeader title={c.title} breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Contracten", href: "/sales/contracten" }, { label: contractCode(c.number) }]}
        description={<span className="flex flex-wrap items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge>{contractCode(c.number)} · <Link href={`/klanten/${c.client.id}`} className="hover:text-accent">{c.client.name}</Link>{c.quote && <> · uit offerte <Link href={`/sales/offertes/${c.quote.id}`} className="hover:text-accent">{quoteCode(c.quote.number)}</Link></>}</span>}
        actions={<ContractStatusActions id={c.id} status={status} hasEnd={!!c.endDate} today={today} noticePreview={noticePreview ? formatDateLong(noticePreview) : null} canEdit={canEdit} canDelete={can(me, "contracten.verwijderen")} />} />

      {signal && (
        <div role="status" className={`mb-4 rounded-md border px-4 py-2.5 text-[13.5px] ${signal.days < 0 ? "border-danger/40 bg-danger/5 text-danger" : "border-warning/40 bg-warning/5"}`}>
          {signal.kind === "notice"
            ? <>Opzeggen of heronderhandelen kan tot en met <strong>{formatDateLong(signal.date)}</strong>{signal.days >= 0 ? ` (nog ${signal.days} dagen)` : " (verstreken; het contract verlengt automatisch)"}.</>
            : <>Het contract loopt af op <strong>{formatDateLong(signal.date)}</strong>{signal.days >= 0 ? ` (over ${signal.days} dagen)` : ""}. Verleng of beëindig het.</>}
        </div>
      )}
      {status === "NOTICE_GIVEN" && c.noticeEffectiveAt && (
        <div role="status" className="mb-4 rounded-md border border-warning/40 bg-warning/5 px-4 py-2.5 text-[13.5px]">
          Opgezegd door {c.noticeBy} op {c.noticeGivenAt ? formatDateLong(c.noticeGivenAt) : "?"}; loopt tot en met <strong>{formatDateLong(c.noticeEffectiveAt)}</strong>.{c.noticeReason ? ` Reden: ${c.noticeReason}` : ""}
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Terugkerend per maand" value={monthly ? formatCents(monthly) : "–"} sub={totals.ONCE.subtotal ? `eenmalig ${formatCents(totals.ONCE.subtotal)}` : "excl. btw"} />
        <StatTile label="Looptijd" value={`${formatDate(c.startDate)} – ${until ? formatDate(until) : "∞"}`} sub={c.endDate ? (c.autoRenew && status === "ACTIVE" ? `verlengt met ${c.renewalMonths ?? 12} mnd · opzegtermijn ${c.noticeMonths} mnd` : `opzegtermijn ${c.noticeMonths} mnd`) : `onbepaalde tijd · opzegtermijn ${c.noticeMonths} mnd`} />
        <StatTile label="Uren deze maand" value={current ? `${formatMinutes(current.usedMinutes)}${included ? ` / ${formatMinutes(current.includedMinutes)}` : ""}` : "–"} sub={current?.overMinutes ? `${formatMinutes(current.overMinutes)} meerwerk${current.overCents !== null ? ` ≈ ${formatCents(current.overCents)}` : ""}` : included ? "binnen de inbegrepen uren" : "geen inbegrepen uren"} />
        <StatTile label="Facturatie" value={c.autoInvoice ? `Dag ${c.billingDay}` : "Handmatig"} sub={c.autoInvoice ? "facturatieverzoek per maand" : "geen automatische verzoeken"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <ContractEditor id={c.id} options={options} editable={canEdit && status !== "ENDED"} lockClient={status !== "DRAFT"}
            header={{
              title: c.title, clientId: c.clientId, startDate: isoDate(c.startDate), endDate: c.endDate ? isoDate(c.endDate) : "", noticeMonths: c.noticeMonths, autoRenew: c.autoRenew,
              renewalMonths: c.renewalMonths ? String(c.renewalMonths) : "12", ownerId: c.ownerId ?? "", includedHours: included ? String(included).replace(".", ",") : "",
              includedWork: c.includedWork ?? "", extraRate: c.extraRateCents ? (c.extraRateCents / 100).toFixed(2).replace(".", ",") : "", billingDay: c.billingDay, autoInvoice: c.autoInvoice, notes: c.notes ?? "",
            }}
            lines={c.lines.map((l) => ({ key: l.id, serviceId: l.serviceId, description: l.description, quantity: Number(l.quantity), unit: l.unit, unitPriceCents: l.unitPriceCents, discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval as Interval }))}
            deliverables={c.deliverables.map((d) => ({ key: d.id, name: d.name, quantity: d.quantity, period: d.period as Interval }))}
            tasks={c.recurringTasks.map((t) => ({ key: t.id, id: t.id, title: t.title, description: t.description ?? "", assigneeId: t.assigneeId ?? "", interval: t.interval as "MONTHLY", dayOfMonth: t.dayOfMonth, estimateMins: t.estimateMins, isActive: t.isActive }))} />

          {hours.length > 0 && (
            <Card>
              <CardHeader title="Urengebruik" description="Contracturen van deze klant (urenregistratie met soort Contract en losse uren die binnen het contract vallen)." />
              <table className="w-full text-[13px]" aria-label="Urengebruik per maand">
                <thead className="border-y border-border text-left text-[12px] text-muted"><tr><th className="px-4 py-1.5 font-medium">Maand</th><th className="px-3 font-medium">Gebruikt</th><th className="px-3 font-medium">Inbegrepen</th><th className="px-3 font-medium">Meerwerk</th><th className="hidden w-48 px-3 font-medium sm:table-cell" /></tr></thead>
                <tbody className="divide-y divide-border">
                  {hours.map((h) => (
                    <tr key={h.period}>
                      <td className="px-4 py-1.5 capitalize">{h.label}</td>
                      <td className="tabular px-3">{formatMinutes(h.usedMinutes)}</td>
                      <td className="tabular px-3">{h.includedMinutes ? formatMinutes(h.includedMinutes) : "–"}</td>
                      <td className="tabular px-3">{h.overMinutes ? <span className="text-warning">{formatMinutes(h.overMinutes)}{h.overCents !== null ? ` · ${formatCents(h.overCents)}` : ""}</span> : "–"}</td>
                      <td className="hidden px-3 py-1 sm:table-cell">{h.includedMinutes ? <Progress value={Math.min(100, h.percent)} label={`Gebruik ${h.label}`} tone={h.percent > 100 ? "danger" : h.percent > 85 ? "warning" : "accent"} /> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Documenten" description="Ondertekende contracten en bijlagen." />
            <ContractDocuments id={c.id} canEdit={canEdit} storageReady={storageMode() !== "none"}
              files={c.files.map((f) => ({ id: f.id, name: f.name, size: Number(f.size), uploadedAt: (f.uploadedAt ?? f.createdAt).toISOString(), by: f.uploadedByLabel }))} />
          </Card>
          {c.deliverables.length > 0 && (
            <Card>
              <CardHeader title="Afgesproken" />
              <ul className="space-y-1 px-4 pb-4 text-[13px]">{c.deliverables.map((d) => <li key={d.id}>{d.quantity}× {d.name} <span className="text-muted">{d.period === "ONCE" ? "in totaal" : INTERVAL_LABEL[d.period as Interval].toLowerCase()}</span></li>)}</ul>
            </Card>
          )}
          <Card>
            <CardHeader title="Facturatieverzoeken" />
            {c.invoiceRequests.length === 0 ? <p className="px-4 pb-4 text-[13px] text-muted">Nog geen facturatieverzoeken.</p> : (
              <ul className="divide-y divide-border border-t border-border text-[13px]">
                {c.invoiceRequests.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 px-4 py-2">
                    <span className="flex-1">{formatInvoiceNumber(r.number)} · {r.period}</span>
                    <span className="tabular">{formatCents(r.totalCents)}</span>
                    <Badge tone={INVOICE_REQUEST_STATUS[r.status].tone}>{INVOICE_REQUEST_STATUS[r.status].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {c.onboardings.length > 0 && (
            <Card>
              <CardHeader title="Onboarding" />
              <ul className="space-y-1 px-4 pb-4 text-[13px]">{c.onboardings.map((o) => <li key={o.id}><Link href={`/klanten/onboarding/${o.id}`} className="hover:text-accent">{o.title}</Link></li>)}</ul>
            </Card>
          )}
          <Card>
            <CardHeader title="Automatische acties" description="Iedere taak, ieder facturatieverzoek en signaal wordt één keer per periode aangemaakt." />
            {c.runs.length === 0 ? <p className="px-4 pb-4 text-[13px] text-muted">Nog niets uitgevoerd.</p> : (
              <ul className="space-y-1.5 px-4 pb-4 text-[12.5px]" aria-label="Automatische acties">
                {c.runs.map((r) => <li key={r.id}><span className="font-medium">{RUN_KIND[r.kind] ?? r.kind}</span> · {r.period}: {r.summary} <span className="text-muted">({formatDateTime(r.createdAt)})</span></li>)}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Historie" />
            <ul className="space-y-1.5 px-4 pb-4 text-[12.5px]">
              {c.events.map((e) => <li key={e.id}>{e.summary} <span className="text-muted">· {e.actorLabel} · {formatDateTime(e.occurredAt)}</span></li>)}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  );
}
