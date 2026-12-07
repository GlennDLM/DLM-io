"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Copy, Download, ExternalLink, FolderPlus, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatCents, formatDate, formatDateTime, parseEuroToCents } from "@/lib/format";
import { EDITABLE_QUOTE, INTERVAL_LABEL, INTERVAL_SUFFIX, formatQty, lineTotal, quoteTotals, tierPrice, type Interval, type QuoteStatusKey, type Tier } from "@/lib/sales";
import type { ServiceRow } from "@/server/services";
import {
  deleteQuoteAction, newVersionAction, projectFromQuoteAction, reviewQuoteAction, saveQuoteAction, sendQuoteAction, submitReviewAction,
} from "../../actions";

type Line = {
  key: string; serviceId: string | null; description: string; details: string; quantity: number; unit: string; unitPriceCents: number; tiers: Tier[];
  discountPercent: number | null; vatRate: number; interval: Interval; optional: boolean; selected: boolean;
};
type Quote = {
  id: string; status: QuoteStatusKey; version: number; title: string; leadId: string | null; clientId: string | null; contactName: string | null; contactEmail: string | null;
  intro: string | null; terms: string | null; paymentTermDays: number; validUntil: string; ownerId: string | null; reviewNote: string | null; approvedBy: string | null;
  sentAt: string | null; viewedAt: string | null; acceptedAt: string | null; acceptedName: string | null; acceptedRole: string | null; rejectReason: string | null;
  publicUrl: string; lead: { id: string; converted: boolean } | null; client: { id: string; name: string } | null;
};
type Opt = { value: string; label: string };

let seq = 0;
const newKey = () => `n${++seq}`;
const euro = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function PriceInput({ cents, onChange, label }: { cents: number; onChange: (c: number) => void; label: string }) {
  const [text, setText] = useState(euro(cents));
  const [bad, setBad] = useState(false);
  return (
    <input aria-label={label} inputMode="decimal" value={text} aria-invalid={bad || undefined}
      onChange={(e) => { setText(e.target.value); const c = parseEuroToCents(e.target.value || "0"); setBad(c === null || c < 0); if (c !== null && c >= 0) onChange(c); }}
      onBlur={() => { if (!bad) setText(euro(cents)); }}
      className={cn("tabular h-8 w-24 rounded-md border bg-surface px-2 text-right text-[13px]", bad ? "border-danger" : "border-border")} />
  );
}

function QtyInput({ qty, onChange, label }: { qty: number; onChange: (q: number) => void; label: string }) {
  const [text, setText] = useState(formatQty(qty));
  return (
    <input aria-label={label} inputMode="decimal" value={text}
      onChange={(e) => { setText(e.target.value); const n = Number(e.target.value.replace(/\./g, "").replace(",", ".")); if (Number.isFinite(n) && n > 0) onChange(Math.round(n * 100) / 100); }}
      onBlur={() => setText(formatQty(qty))}
      className="tabular h-8 w-16 rounded-md border border-border bg-surface px-2 text-right text-[13px]" />
  );
}

export function QuoteBuilder({ quote, lines: initialLines, services, rates, staff, events, versions, can }: {
  quote: Quote; lines: Line[]; services: ServiceRow[]; rates: { id: string; name: string; cents: number }[]; staff: Opt[];
  events: { id: string; summary: string; at: string; actor: string | null }[];
  versions: { id: string; version: number; reason: string; totalCents: number; createdAt: string }[];
  can: { edit: boolean; approve: boolean; del: boolean; project: boolean };
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const editable = can.edit && EDITABLE_QUOTE.includes(quote.status);
  const [h, setH] = useState({
    title: quote.title, contactName: quote.contactName ?? "", contactEmail: quote.contactEmail ?? "", intro: quote.intro ?? "", terms: quote.terms ?? "",
    paymentTermDays: String(quote.paymentTermDays), validUntil: quote.validUntil, ownerId: quote.ownerId ?? "",
  });
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<null | "changes" | "delete" | "send">(null);
  const [note, setNote] = useState("");
  const totals = useMemo(() => quoteTotals(lines), [lines]);

  const setHeader = (k: keyof typeof h) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { setH((s) => ({ ...s, [k]: e.target.value })); setDirty(true); };
  const update = (key: string, patch: Partial<Line>) => { setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))); setDirty(true); };
  const remove = (key: string) => { setLines((ls) => ls.filter((l) => l.key !== key)); setDirty(true); };
  const moveLine = (i: number, d: -1 | 1) => { setLines((ls) => { const n = [...ls]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; }); setDirty(true); };
  const add = (l: Omit<Line, "key" | "selected">) => { setLines((ls) => [...ls, { ...l, key: newKey(), selected: !l.optional }]); setDirty(true); };
  const addService = (id: string) => {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    add({ serviceId: s.id, description: s.name, details: s.description ?? "", quantity: 1, unit: s.unit, unitPriceCents: s.priceCents, tiers: s.tiers, discountPercent: null, vatRate: s.vatRate, interval: s.interval as Interval, optional: false });
  };
  const addRate = (id: string) => {
    const r = rates.find((x) => x.id === id);
    if (r) add({ serviceId: null, description: `Werkzaamheden (${r.name})`, details: "", quantity: 1, unit: "uur", unitPriceCents: r.cents, tiers: [], discountPercent: null, vatRate: 21, interval: "ONCE", optional: false });
  };

  const save = (then?: () => void) => start(async () => {
    const r = await saveQuoteAction(quote.id, { ...h, leadId: quote.leadId ?? "", clientId: quote.clientId ?? "" }, lines.map((l) => ({
      serviceId: l.serviceId, description: l.description.trim(), details: l.details.trim() || null, quantity: l.quantity, unit: l.unit, unitPriceCents: l.unitPriceCents,
      tiers: l.tiers.length ? l.tiers : null, discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval, optional: l.optional,
    })));
    setErrors(r.ok ? {} : r.fieldErrors ?? {});
    if (!r.ok) { toast(r.message, "error"); return; }
    setDirty(false);
    if (then) then(); else { toast(r.message, "success"); router.refresh(); }
  });
  const act = (fn: () => Promise<{ ok: boolean; message: string; data?: unknown }>, after?: (data: unknown) => void) => start(async () => {
    const r = await fn();
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { setDialog(null); after?.(r.data); router.refresh(); }
  });
  const copy = async () => { await navigator.clipboard.writeText(quote.publicUrl); toast("Klantlink gekopieerd."); };

  // ── Actiebalk per status
  const s = quote.status;
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {editable && <Button size="sm" variant={dirty ? "primary" : "secondary"} loading={pending && dirty} onClick={() => save()} disabled={!dirty}>Opslaan</Button>}
      {can.edit && s === "DRAFT" && !can.approve && <Button size="sm" disabled={dirty || pending} onClick={() => act(() => submitReviewAction(quote.id))}><CheckCircle2 className="size-4" />Ter controle aanbieden</Button>}
      {can.approve && s === "IN_REVIEW" && <>
        <Button size="sm" disabled={dirty || pending} onClick={() => act(() => reviewQuoteAction(quote.id, true, ""))}><CheckCircle2 className="size-4" />Goedkeuren</Button>
        <Button size="sm" variant="secondary" disabled={dirty || pending} onClick={() => { setNote(""); setDialog("changes"); }}>Aanpassing vragen</Button>
      </>}
      {can.edit && (s === "APPROVED" || (s !== "IN_REVIEW" && EDITABLE_QUOTE.includes(s) && can.approve) || (s === "IN_REVIEW" && can.approve)) && (
        <Button size="sm" disabled={dirty || pending} onClick={() => setDialog("send")}><Send className="size-4" />Versturen</Button>
      )}
      {["SENT", "VIEWED", "ACCEPTED", "REJECTED", "EXPIRED"].includes(s) && <Button size="sm" variant="secondary" onClick={copy}><Copy className="size-4" />Klantlink kopiëren</Button>}
      {can.edit && ["SENT", "VIEWED", "REJECTED", "EXPIRED"].includes(s) && <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(() => newVersionAction(quote.id))}><Undo2 className="size-4" />Nieuwe versie</Button>}
      {s === "ACCEPTED" && can.project && quote.clientId && <Button size="sm" disabled={pending} onClick={() => act(() => projectFromQuoteAction(quote.id), (d) => router.push(`/projecten/${(d as { projectId: string }).projectId}`))}><FolderPlus className="size-4" />Project aanmaken</Button>}
      <a href={`/sales/offertes/${quote.id}/pdf`} className={buttonClasses("secondary", "sm")} target="_blank" rel="noopener"><Download className="size-4" />PDF</a>
      {can.del && s !== "ACCEPTED" && <Button size="sm" variant="ghost" aria-label="Offerte verwijderen" onClick={() => setDialog("delete")}><Trash2 className="size-4" /></Button>}
    </div>
  );

  const banner = (() => {
    if (s === "DRAFT" && quote.reviewNote) return <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-[13.5px]"><strong>Aanpassing gevraagd:</strong> {quote.reviewNote}</div>;
    if (s === "IN_REVIEW") return <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-[13.5px]">Deze offerte staat ter controle{can.approve ? ". Keur hem goed of vraag een aanpassing." : " bij een collega die offertes mag goedkeuren."}</div>;
    if (s === "APPROVED") return <div className="rounded-md border border-accent/30 bg-accent-soft p-3 text-[13.5px]">Goedgekeurd{quote.approvedBy ? ` door ${quote.approvedBy}` : ""}. Klaar om te versturen.</div>;
    if (s === "SENT" || s === "VIEWED") return <div className="rounded-md border border-accent/30 bg-accent-soft p-3 text-[13.5px]">Verstuurd op {quote.sentAt ? formatDateTime(quote.sentAt) : "–"}{quote.viewedAt ? ` · bekeken op ${formatDateTime(quote.viewedAt)}` : " · nog niet bekeken"}. Wijzigen kan via “Nieuwe versie”. <a href={quote.publicUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-accent hover:underline">Klantweergave<ExternalLink className="size-3" /></a></div>;
    if (s === "ACCEPTED") return <div className="rounded-md border border-success/40 bg-success/10 p-3 text-[13.5px]"><strong>Geaccepteerd</strong> door {quote.acceptedName}{quote.acceptedRole ? ` (${quote.acceptedRole})` : ""} op {quote.acceptedAt ? formatDateTime(quote.acceptedAt) : ""}. De geaccepteerde versie is bevroren.
      {quote.lead && !quote.lead.converted && !quote.clientId && <> Zet de <Link href={`/sales/leads/${quote.lead.id}`} className="text-accent hover:underline">lead</Link> om naar een klant om een project te kunnen maken.</>}</div>;
    if (s === "REJECTED") return <div className="rounded-md border border-danger/40 bg-danger/10 p-3 text-[13.5px]"><strong>Afgewezen</strong>{quote.rejectReason ? `: ${quote.rejectReason}` : ""}</div>;
    if (s === "EXPIRED") return <div className="rounded-md border border-border bg-surface-2 p-3 text-[13.5px]">Verlopen op {formatDate(quote.validUntil)}. Maak een nieuwe versie met een nieuwe geldigheidsdatum.</div>;
    return null;
  })();

  const serviceGroups = [...new Set(services.map((x) => x.category))];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3">{actions}{banner}</div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Titel" value={h.title} onChange={setHeader("title")} disabled={!editable} error={errors.title} containerClassName="sm:col-span-2" />
              <TextField label="Ter attentie van" value={h.contactName} onChange={setHeader("contactName")} disabled={!editable} error={errors.contactName} />
              <TextField label="E-mailadres ontvanger" type="email" value={h.contactEmail} onChange={setHeader("contactEmail")} disabled={!editable} error={errors.contactEmail} />
              <TextField label="Geldig tot en met" type="date" value={h.validUntil} onChange={setHeader("validUntil")} disabled={!editable} error={errors.validUntil} />
              <TextField label="Betaaltermijn (dagen)" type="number" min={0} max={120} value={h.paymentTermDays} onChange={setHeader("paymentTermDays")} disabled={!editable} error={errors.paymentTermDays} />
              <SelectField label="Verantwoordelijke" value={h.ownerId} onChange={setHeader("ownerId")} disabled={!editable} options={staff} />
              <TextAreaField label="Inleiding" value={h.intro} onChange={setHeader("intro")} disabled={!editable} rows={3} error={errors.intro} containerClassName="sm:col-span-2" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Offerteregels" description="Prijzen excl. btw. Optionele regels kan de klant zelf aanvinken bij het accepteren." />
            {errors.lines && <p className="px-5 pb-2 text-[13px] text-danger" role="alert">{errors.lines}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[13px]" aria-label="Offerteregels">
                <thead className="border-y border-border text-left text-[12px] text-muted">
                  <tr><th className="px-4 py-2 font-medium">Omschrijving</th><th className="px-2 py-2 text-right font-medium">Aantal</th><th className="px-2 py-2 font-medium">Per</th><th className="px-2 py-2 text-right font-medium">Prijs</th><th className="px-2 py-2 text-right font-medium">Korting</th><th className="px-2 py-2 font-medium">Btw</th><th className="px-2 py-2 font-medium">Frequentie</th><th className="px-2 py-2 text-right font-medium">Totaal</th><th className="px-2 py-2" /></tr>
                </thead>
                <tbody className="divide-y divide-border align-top">
                  {lines.map((l, i) => {
                    const unit = tierPrice(l.unitPriceCents, l.quantity, l.tiers);
                    return (
                      <tr key={l.key} className={cn(l.optional && "bg-surface-2/40")}>
                        <td className="px-4 py-2">
                          {editable ? <>
                            <input aria-label={`Omschrijving regel ${i + 1}`} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} className="h-8 w-full rounded-md border border-border bg-surface px-2 font-medium" />
                            <textarea aria-label={`Toelichting regel ${i + 1}`} value={l.details} onChange={(e) => update(l.key, { details: e.target.value })} rows={l.details ? 2 : 1} placeholder="Toelichting (optioneel)" className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] text-muted" />
                            <label className="mt-1 flex items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" checked={l.optional} onChange={(e) => update(l.key, { optional: e.target.checked, selected: !e.target.checked })} className="size-3.5 accent-[var(--accent)]" />Optioneel</label>
                          </> : <>
                            <div className="font-medium">{l.description}{l.optional && <Badge className="ml-2">{l.selected && s === "ACCEPTED" ? "Optie gekozen" : "Optioneel"}</Badge>}</div>
                            {l.details && <div className="whitespace-pre-wrap text-[12.5px] text-muted">{l.details}</div>}
                          </>}
                          {l.tiers.length > 0 && <div className="mt-1 text-[11.5px] text-muted">Staffel: {l.tiers.map((t) => `vanaf ${formatQty(t.fromQty)} ${formatCents(t.priceCents)}`).join(" · ")}</div>}
                        </td>
                        <td className="px-2 py-2 text-right">{editable ? <QtyInput qty={l.quantity} onChange={(q) => update(l.key, { quantity: q })} label={`Aantal regel ${i + 1}`} /> : formatQty(l.quantity)}</td>
                        <td className="px-2 py-2">{editable ? <input aria-label={`Eenheid regel ${i + 1}`} value={l.unit} onChange={(e) => update(l.key, { unit: e.target.value })} className="h-8 w-16 rounded-md border border-border bg-surface px-2" /> : l.unit}</td>
                        <td className="px-2 py-2 text-right">{editable ? <PriceInput cents={l.unitPriceCents} onChange={(c) => update(l.key, { unitPriceCents: c })} label={`Prijs regel ${i + 1}`} /> : formatCents(unit)}
                          {editable && unit !== l.unitPriceCents && <div className="tabular text-[11.5px] text-accent">staffel {formatCents(unit)}</div>}</td>
                        <td className="px-2 py-2 text-right">{editable ? <input aria-label={`Korting regel ${i + 1}`} type="number" min={0} max={100} value={l.discountPercent ?? ""} onChange={(e) => update(l.key, { discountPercent: e.target.value ? Math.min(100, Math.max(0, Math.round(Number(e.target.value)))) : null })} className="tabular h-8 w-14 rounded-md border border-border bg-surface px-2 text-right" /> : l.discountPercent ? `${l.discountPercent}%` : ""}</td>
                        <td className="px-2 py-2">{editable ? <select aria-label={`Btw regel ${i + 1}`} value={l.vatRate} onChange={(e) => update(l.key, { vatRate: Number(e.target.value) })} className="h-8 rounded-md border border-border bg-surface px-1">{[21, 9, 0].map((v) => <option key={v} value={v}>{v}%</option>)}</select> : `${l.vatRate}%`}</td>
                        <td className="px-2 py-2">{editable ? <select aria-label={`Frequentie regel ${i + 1}`} value={l.interval} onChange={(e) => update(l.key, { interval: e.target.value as Interval })} className="h-8 rounded-md border border-border bg-surface px-1">{Object.entries(INTERVAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> : INTERVAL_LABEL[l.interval]}</td>
                        <td className="tabular px-2 py-2 text-right font-medium">{formatCents(lineTotal(l))}<span className="text-[11.5px] font-normal text-muted">{INTERVAL_SUFFIX[l.interval]}</span></td>
                        <td className="px-2 py-2">{editable && <div className="flex">
                          <Button variant="ghost" size="sm" aria-label={`Regel ${i + 1} omhoog`} disabled={i === 0} onClick={() => moveLine(i, -1)}><ArrowUp className="size-3.5" /></Button>
                          <Button variant="ghost" size="sm" aria-label={`Regel ${i + 1} omlaag`} disabled={i === lines.length - 1} onClick={() => moveLine(i, 1)}><ArrowDown className="size-3.5" /></Button>
                          <Button variant="ghost" size="sm" aria-label={`Regel ${i + 1} verwijderen`} onClick={() => remove(l.key)}><Trash2 className="size-3.5" /></Button>
                        </div>}</td>
                      </tr>
                    );
                  })}
                  {lines.length === 0 && <tr><td colSpan={9} className="px-4 py-6 text-center text-muted">Nog geen regels. Voeg een dienst, uurtarief of eigen regel toe.</td></tr>}
                </tbody>
              </table>
            </div>
            {editable && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
                {services.length > 0 && (
                  <select aria-label="Dienst toevoegen" value="" onChange={(e) => addService(e.target.value)} className="h-8 rounded-md border border-border bg-surface px-2 text-[13px]">
                    <option value="">+ Dienst uit de bibliotheek…</option>
                    {serviceGroups.map((g) => <optgroup key={g} label={g}>{services.filter((x) => x.category === g).map((x) => <option key={x.id} value={x.id}>{x.name} – {formatCents(x.priceCents)}/{x.unit}</option>)}</optgroup>)}
                  </select>
                )}
                {rates.length > 0 && (
                  <select aria-label="Uurtarief toevoegen" value="" onChange={(e) => addRate(e.target.value)} className="h-8 rounded-md border border-border bg-surface px-2 text-[13px]">
                    <option value="">+ Uren tegen tarief…</option>
                    {rates.map((r) => <option key={r.id} value={r.id}>{r.name} – {formatCents(r.cents)}/uur</option>)}
                  </select>
                )}
                <Button size="sm" variant="secondary" onClick={() => add({ serviceId: null, description: "", details: "", quantity: 1, unit: "stuk", unitPriceCents: 0, tiers: [], discountPercent: null, vatRate: 21, interval: "ONCE", optional: false })}><Plus className="size-4" />Eigen regel</Button>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <TextAreaField label="Voorwaarden" value={h.terms} onChange={setHeader("terms")} disabled={!editable} rows={6} error={errors.terms} />
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5 xl:sticky xl:top-20" aria-label="Totalen">
            <h2 className="mb-3 text-[13px] font-semibold">Totalen</h2>
            {(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as Interval[]).filter((k) => totals[k].subtotal).map((k) => (
              <div key={k} className="mb-3 text-[13.5px]">
                <div className="font-medium text-accent">{INTERVAL_LABEL[k]}</div>
                <div className="flex justify-between"><span>Excl. btw</span><span className="tabular">{formatCents(totals[k].subtotal)}</span></div>
                <div className="flex justify-between text-muted"><span>Btw</span><span className="tabular">{formatCents(totals[k].vat)}</span></div>
                <div className="flex justify-between font-semibold"><span>Incl. btw</span><span className="tabular">{formatCents(totals[k].total)}</span></div>
              </div>
            ))}
            {totals.optionalCents > 0 && <div className="mb-3 flex justify-between text-[13px] text-muted"><span>Optioneel (niet in totaal)</span><span className="tabular">{formatCents(totals.optionalCents)}</span></div>}
            <div className="flex justify-between border-t border-border pt-2 text-[13.5px] font-semibold"><span>Waarde eerste jaar</span><span className="tabular">{formatCents(totals.firstYearCents)}</span></div>
            <p className="mt-1 text-[12px] text-muted">Excl. btw: eenmalig + 12× maand + 4× kwartaal + jaar.</p>
            {dirty && <p className="mt-3 text-[12.5px] text-warning">Niet-opgeslagen wijzigingen</p>}
          </Card>

          <Card>
            <CardHeader title="Historie" />
            <ul className="space-y-2 px-5 pb-4 text-[13px]" aria-label="Offertehistorie">
              {events.map((e) => <li key={e.id}><div className="text-[12px] text-muted">{formatDateTime(e.at)}{e.actor ? ` · ${e.actor}` : ""}</div>{e.summary}</li>)}
            </ul>
            {versions.length > 0 && <>
              <h3 className="border-t border-border px-5 pb-1 pt-3 text-[12px] font-semibold text-muted">Bewaarde versies</h3>
              <ul className="px-5 pb-4 text-[13px]" aria-label="Versies">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2 py-1">
                    <span>Versie {v.version} · {v.reason} · {formatDate(v.createdAt)}</span>
                    <a href={`/sales/offertes/${quote.id}/pdf?versie=${v.id}`} target="_blank" rel="noopener" className="text-accent hover:underline">PDF</a>
                  </li>
                ))}
              </ul>
            </>}
          </Card>
        </div>
      </div>

      <Modal open={dialog === "changes"} onClose={() => setDialog(null)} title="Aanpassing vragen" size="sm"
        footer={<><Button variant="secondary" onClick={() => setDialog(null)}>Annuleren</Button><Button loading={pending} onClick={() => act(() => reviewQuoteAction(quote.id, false, note))}>Terugsturen</Button></>}>
        <TextAreaField label="Wat moet er anders?" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      </Modal>
      <ConfirmDialog open={dialog === "send"} tone="primary" title="Offerte versturen?" confirmLabel="Versturen" loading={pending}
        description={<>Versie {quote.version} wordt bevroren en {h.contactEmail ? <>per e-mail verstuurd aan <strong>{h.contactEmail}</strong> (als e-mail is ingesteld)</> : "klaargezet"}. Je kunt daarna de klantlink kopiëren. De klant kan online bekijken, downloaden en digitaal accepteren.</>}
        onCancel={() => setDialog(null)}
        onConfirm={() => act(() => sendQuoteAction(quote.id), async (d) => { const url = (d as { url: string } | undefined)?.url; if (url) await navigator.clipboard.writeText(url).catch(() => {}); })} />
      <ConfirmDialog open={dialog === "delete"} title="Offerte verwijderen?" confirmLabel="Verwijderen" loading={pending}
        description="De offerte gaat naar de prullenbak. De klantlink werkt dan niet meer."
        onCancel={() => setDialog(null)} onConfirm={() => act(() => deleteQuoteAction(quote.id), () => router.push("/sales/offertes"))} />
    </div>
  );
}
