"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/controls";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatCents, formatDateLong, formatDateTime } from "@/lib/format";
import { HOSTING_KIND, HOSTING_STATUS, INTERVAL, addInterval, monthlyCents } from "@/lib/hosting";
import type { AssetDetail } from "@/server/hosting";
import { deleteAssetAction, recordRenewalAction, runCheckAction, setAssetStatusAction } from "../actions";
import { AssetForm, NewAssetButton, type AssetFormOptions } from "../asset-form";
import { CheckBadge, Money, RenewalCell, nlDate } from "../hosting-ui";

const INVOICE_STATUS = { OPEN: "Open", INVOICED: "Gefactureerd", PAID: "Betaald", CANCELLED: "Geannuleerd" } as const;

export function AssetCard({ a, options }: { a: AssetDetail; options: AssetFormOptions }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [invoice, setInvoice] = useState(a.autoInvoice);
  const [confirm, setConfirm] = useState<"delete" | "cancel" | "end" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    toast(res.message, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
    return res.ok;
  };
  const canRenew = a.can.edit && !!a.renewalDate && a.interval !== "ONCE" && (a.status === "ACTIVE" || a.status === "PENDING");
  const nextDate = a.renewalDate && a.interval !== "ONCE" ? addInterval(new Date(`${a.renewalDate}T00:00:00Z`), a.interval) : null;
  const margin = a.finance && a.priceCents !== null && a.costCents !== null ? a.priceCents - a.costCents : null;

  return (
    <div className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-5">
        <Card>
          <CardHeader title="Gegevens" actions={a.can.edit ? <Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-3.5" />Bewerken</Button> : undefined} />
          <dl className="divide-y divide-border px-5 pb-3 text-[13.5px]">
            <Row label="Status"><Badge tone={HOSTING_STATUS[a.status].tone}>{HOSTING_STATUS[a.status].label}</Badge></Row>
            <Row label="Soort">{HOSTING_KIND[a.kind].label}</Row>
            <Row label="Klant">{a.client ? <Link href={`/klanten/${a.client.id}`} className="text-accent hover:underline">{a.client.name}</Link> : "Intern (geen klant)"}</Row>
            <Row label="Website">{a.website ? <Link href={`/werkplekken/webdesign/${a.website.id}`} className="text-accent hover:underline">{a.website.domain}</Link> : null}</Row>
            <Row label={a.kind === "DOMAIN" ? "Gehost op" : "Hoort bij"}>{a.parent ? <Link href={`/werkplekken/hosting/${a.parent.id}`} className="text-accent hover:underline">{a.parent.title}</Link> : null}</Row>
            <Row label="Leverancier">{a.provider}</Row>
            <Row label="Pakket">{a.plan}</Row>
            <Row label="Startdatum">{a.startDate ? nlDate(a.startDate) : null}</Row>
            <Row label={a.interval === "ONCE" ? "Einddatum" : "Verlengdatum"}>{a.renewalDate ? <RenewalCell r={a} /> : null}</Row>
            <Row label="Periode">{INTERVAL[a.interval].label}{a.interval !== "ONCE" ? (a.autoRenew ? " · automatisch verlengd" : " · handmatig verlengen") : ""}{a.interval !== "ONCE" ? ` · herinnering ${a.reminderDays} dagen vooraf` : ""}</Row>
            <Row label="Verantwoordelijk">{a.assignee?.name}</Row>
            <Row label="Notities">{a.notes ? <span className="whitespace-pre-line">{a.notes}</span> : null}</Row>
          </dl>
          {a.can.edit && (
            <div className="flex flex-wrap gap-2 border-t border-border px-5 py-3">
              {canRenew && <Button size="sm" onClick={() => { setInvoice(a.autoInvoice && !!a.client && a.priceCents !== null); setRenewing(true); }}><CalendarCheck className="size-3.5" />Verlenging vastleggen</Button>}
              {(a.status === "ACTIVE" || a.status === "PENDING") && <Button size="sm" variant="secondary" onClick={() => setConfirm("cancel")}>Opzeggen</Button>}
              {a.status === "CANCELLED" && <Button size="sm" variant="secondary" loading={busy === "active"} onClick={() => run("active", () => setAssetStatusAction(a.id, "ACTIVE"))}>Opzegging intrekken</Button>}
              {a.status === "ENDED" && <Button size="sm" variant="secondary" loading={busy === "active"} onClick={() => run("active", () => setAssetStatusAction(a.id, "ACTIVE"))}>Weer actief maken</Button>}
              {a.status !== "ENDED" && <Button size="sm" variant="ghost" onClick={() => setConfirm("end")}>Nu beëindigen</Button>}
              {a.can.delete && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setConfirm("delete")}><Trash2 className="size-3.5" />Verwijderen</Button>}
            </div>
          )}
        </Card>

        {(a.kind === "HOSTING" || a.kind === "DOMAIN" || a.children.length > 0) && (
          <Card>
            <CardHeader title={a.kind === "HOSTING" ? "Op deze hosting" : "Gekoppeld"} description={a.kind === "HOSTING" ? "Domeinen, e-mail en licenties die bij dit pakket horen." : "E-mail en andere diensten op dit domein."}
              actions={a.can.edit && a.status !== "ENDED" ? <NewAssetButton options={options} label="Koppelen" variant="ghost" defaults={{ clientId: a.clientId, parentId: a.id, websiteId: a.websiteId, kind: a.kind === "HOSTING" ? "DOMAIN" : "EMAIL", provider: a.provider, checkEnabled: a.kind === "HOSTING" }} /> : undefined} />
            {a.children.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog niets gekoppeld.</p> : (
              <ul className="divide-y divide-border border-t border-border" aria-label="Gekoppeld">
                {a.children.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-[13px]">
                    <Link href={`/werkplekken/hosting/${c.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-accent">{c.name}</Link>
                    <span className="text-xs text-muted">{HOSTING_KIND[c.kind].label}</span>
                    <RenewalCell r={c} />
                    <CheckBadge state={c.checkState} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card>
          <CardHeader title="Historie" />
          <ol className="px-5 pb-4" aria-label="Historie">
            {a.events.map((e) => (
              <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
                <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border" />
                <p className="text-[13px]">{e.summary}</p><p className="text-xs text-muted">{e.by} · {formatDateTime(e.at)}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="space-y-5">
        {a.kind === "DOMAIN" && (
          <Card>
            <CardHeader title="SSL en bereikbaarheid" description={a.checkEnabled ? "Wordt dagelijks gecontroleerd." : "Dagelijkse controle staat uit."}
              actions={a.can.edit ? <Button size="sm" variant="secondary" loading={busy === "check"} onClick={() => run("check", () => runCheckAction(a.id))}><RefreshCw className="size-3.5" />Nu controleren</Button> : undefined} />
            <dl className="space-y-1.5 px-5 pb-5 text-[13px]" aria-label="Controle">
              <div className="flex justify-between gap-3"><dt className="text-muted">Uitkomst</dt><dd><CheckBadge state={a.checkEnabled || a.checkedAt ? (a.checkState === "off" ? "unchecked" : a.checkState) : "off"} /></dd></div>
              {a.checkError && <p className="rounded-md bg-danger/10 px-2.5 py-1.5 text-danger">{a.checkError}</p>}
              <div className="flex justify-between gap-3"><dt className="text-muted">SSL geldig tot</dt><dd className={cn(a.checkState === "warning" && "font-medium text-warning")}>{a.sslValidTo ? formatDateLong(a.sslValidTo) : "–"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Uitgever</dt><dd className="truncate">{a.sslIssuer ?? "–"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Website</dt><dd>{a.httpStatus !== null ? `HTTP ${a.httpStatus}${a.responseMs !== null ? ` · ${a.responseMs} ms` : ""}` : "–"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Laatst gecontroleerd</dt><dd>{a.checkedAt ? formatDateTime(a.checkedAt) : "Nog niet"}</dd></div>
            </dl>
          </Card>
        )}
        <Card>
          <CardHeader title="Bedragen" description="Excl. btw." />
          <dl className="space-y-1.5 px-5 pb-5 text-[13px]" aria-label="Bedragen">
            <div className="flex justify-between gap-3"><dt className="text-muted">Verkoopprijs</dt><dd><Money cents={a.priceCents} interval={a.interval} /></dd></div>
            {a.finance && <div className="flex justify-between gap-3"><dt className="text-muted">Inkoopprijs</dt><dd><Money cents={a.costCents} interval={a.interval} /></dd></div>}
            {margin !== null && <div className="flex justify-between gap-3 border-t border-border pt-1.5"><dt className="text-muted">Marge</dt><dd className={cn("font-medium", margin < 0 && "text-danger")}><Money cents={margin} interval={a.interval} /></dd></div>}
            {a.interval !== "ONCE" && a.priceCents !== null && a.interval !== "MONTHLY" && <div className="flex justify-between gap-3 text-xs text-muted"><dt>Per maand</dt><dd>{formatCents(Math.round(monthlyCents(a.priceCents, a.interval)))}</dd></div>}
            <p className="pt-1 text-xs text-muted">{a.autoInvoice ? "Bij elke verlenging wordt een facturatieverzoek voorbereid." : "Er worden geen facturatieverzoeken gemaakt (bijv. omdat het via een contract loopt)."}</p>
          </dl>
          {a.invoices.length > 0 && (
            <ul className="divide-y divide-border border-t border-border text-[13px]" aria-label="Facturatieverzoeken">
              {a.invoices.map((r) => <li key={r.id} className="flex justify-between gap-2 px-5 py-2"><Link href="/losse-uren?tab=facturatie" className="hover:text-accent">{r.code}</Link><span className="text-muted">{INVOICE_STATUS[r.status]}</span><span className="tabular">{formatCents(r.totalCents)}</span></li>)}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Bewerken" size="lg">
        {editing && <AssetForm options={options} initial={{
          id: a.id, kind: a.kind, name: a.name, status: a.status, clientId: a.clientId, websiteId: a.websiteId, parentId: a.parentId, provider: a.provider, plan: a.plan,
          startDate: a.startDate, renewalDate: a.renewalDate, interval: a.interval, autoRenew: a.autoRenew, autoInvoice: a.autoInvoice, reminderDays: a.reminderDays,
          costCents: a.costCents, priceCents: a.priceCents, assigneeId: a.assigneeId, notes: a.notes, checkEnabled: a.checkEnabled,
        }} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); router.refresh(); }} />}
      </Modal>
      <Modal open={renewing} onClose={() => setRenewing(false)} title="Verlenging vastleggen" description={a.renewalDate && nextDate ? `De verlengdatum gaat van ${nlDate(a.renewalDate)} naar ${formatDateLong(nextDate)}.` : undefined}>
        {renewing && (
          <form className="space-y-4" aria-label="Verlenging vastleggen" onSubmit={async (e) => { e.preventDefault(); if (await run("renew", () => recordRenewalAction(a.id, a.renewalDate!, invoice))) setRenewing(false); }}>
            <Checkbox label={`Facturatieverzoek maken${a.priceCents !== null ? ` (${formatCents(a.priceCents)})` : ""}`} checked={invoice} disabled={!a.client || a.priceCents === null} onChange={(e) => setInvoice(e.target.checked)} />
            {(!a.client || a.priceCents === null) && <p className="text-xs text-muted">Alleen mogelijk bij een klant met een verkoopprijs.</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setRenewing(false)}>Annuleren</Button><Button type="submit" loading={busy === "renew"}>Verlengen</Button></div>
          </form>
        )}
      </Modal>
      <ConfirmDialog open={confirm === "cancel"} title={`${a.name} opzeggen?`} confirmLabel="Opzeggen"
        description={a.renewalDate ? `Loopt door tot ${nlDate(a.renewalDate)} en wordt daarna automatisch beëindigd. Zeg ook op bij de leverancier${a.provider ? ` (${a.provider})` : ""}.` : "Zeg ook op bij de leverancier."}
        onCancel={() => setConfirm(null)} onConfirm={async () => { await run("cancel", () => setAssetStatusAction(a.id, "CANCELLED")); setConfirm(null); }} />
      <ConfirmDialog open={confirm === "end"} title={`${a.name} nu beëindigen?`} confirmLabel="Beëindigen"
        description="Telt daarna niet meer mee voor kosten, omzet, verlengingen en controles."
        onCancel={() => setConfirm(null)} onConfirm={async () => { await run("end", () => setAssetStatusAction(a.id, "ENDED")); setConfirm(null); }} />
      <ConfirmDialog open={confirm === "delete"} title={`${a.name} verwijderen?`} confirmLabel="Verwijderen"
        description="Gaat naar de prullenbak en is daar te herstellen. Beëindigen is meestal beter: dan blijft de historie zichtbaar."
        onCancel={() => setConfirm(null)} onConfirm={async () => { const res = await deleteAssetAction(a.id); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.push("/werkplekken/hosting"); }} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children ?? <span className="text-subtle">–</span>}</dd>
    </div>
  );
}
