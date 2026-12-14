"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { FileText, Inbox, Pencil, Plus, Receipt } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox, FilterBar, FilterChip } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatCents, formatDateTime } from "@/lib/format";
import { contractCode } from "@/lib/contracts";
import {
  INVOICE_REQUEST_STATUS, LOOSE_DECISIONS, LOOSE_STATUS, formatHM, formatHours, formatInvoiceNumber, formatLooseNumber, formatMonth, invoiceLines, looseEditableByOwner, type LooseStatusKey,
} from "@/lib/hours";
import type { TimeFormOptions } from "@/server/hours";
import { createInvoiceRequestAction, invoiceStatusAction, processLooseAction, saveLoose } from "./actions";

export type LooseItem = {
  id: string; number: number; date: string; month: string; minutes: number; billableMinutes: number | null; description: string; reason: string | null;
  priceAgreed: boolean; priceAgreement: string | null; notes: string | null; status: LooseStatusKey; reviewNote: string | null;
  user: { id: string; name: string; avatar: string | null }; client: { id: string; name: string } | null; project: { id: string; name: string } | null;
  clientId: string | null; projectId: string | null; invoiceNumber: number | null;
  rateId: string | null; rateName: string | null; rateCents: number | null; discountPercent: number | null; valueCents: number | null;
  events: { id: string; at: string; summary: string; actor: string }[];
};
type Opt = { value: string; label: string };
type InvoiceReq = { id: string; number: number; client: string; period: string; status: "OPEN" | "INVOICED" | "PAID" | "CANCELLED"; totalCents: number; count: number; lineCount: number; contract: { id: string; number: number } | null; hosting?: { id: string; name: string } | null; createdAt: string };

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const fmtDay = (s: string) => new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));

// ───────────────────────── Indienen / aanpassen (medewerker) ─────────────────────────

function LooseFormModal({ open, onClose, item, options }: { open: boolean; onClose: () => void; item?: LooseItem; options: TimeFormOptions }) {
  const router = useRouter();
  const [agreed, setAgreed] = useState(item?.priceAgreed ?? false);
  const save = useFormAction(saveLoose, { onSuccess: () => { onClose(); router.refresh(); } });
  const err = save.fieldError;
  return (
    <Modal open={open} onClose={onClose} size="lg" title={item ? `${formatLooseNumber(item.number)} aanpassen` : "Losse uren registreren"}
      description={item?.status === "INFO_NEEDED" ? `Gevraagd door Arshed: ${item.reviewNote}` : "Kleine aanpassingen en extra werk buiten een project of contract. Na het indienen komen ze direct bij Arshed."}>
      <form onSubmit={save.onSubmit} noValidate className="space-y-4">
        {item && <input type="hidden" name="id" value={item.id} />}
        <div className="grid gap-4 sm:grid-cols-[10rem_8rem_1fr]">
          <TextField name="date" type="date" label="Datum" required defaultValue={item?.date ?? today()} max={today()} error={err("date")} />
          <TextField name="duration" label="Uren" required defaultValue={item ? formatHM(item.minutes) : ""} error={err("duration")} placeholder="0:30 of 0,5" autoFocus={!item} />
          <SelectField name="clientId" label="Klant" defaultValue={item?.clientId ?? ""} error={err("clientId")} options={[{ value: "", label: "Intern / nog in te delen" }, ...options.clients]} />
        </div>
        <TextAreaField name="description" label="Uitgevoerde werkzaamheden" required rows={3} defaultValue={item?.description ?? ""} error={err("description")} placeholder="Bijv. openingstijden op de website aangepast" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="reason" label="Waarom los werk?" defaultValue={item?.reason ?? ""} error={err("reason")} placeholder="Bijv. buiten het onderhoudscontract" />
          <SelectField name="projectId" label="Project (optioneel)" defaultValue={item?.projectId ?? ""} error={err("projectId")} options={[{ value: "", label: "Geen project" }, ...options.projects]} />
        </div>
        <div className="rounded-md border border-border p-3">
          <Checkbox name="priceAgreed" label="Er is vooraf een prijsafspraak gemaakt" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          {agreed && <TextField name="priceAgreement" label="Welke afspraak?" containerClassName="mt-3" defaultValue={item?.priceAgreement ?? ""} error={err("priceAgreement")} placeholder="Bijv. vaste prijs € 75" />}
        </div>
        <TextAreaField name="notes" label="Opmerkingen (optioneel)" rows={2} defaultValue={item?.notes ?? ""} error={err("notes")} />
        <p className="text-xs text-muted">Bijlagen toevoegen kan zodra bestanden er zijn (fase 13). Zet een link in de opmerkingen als dat nodig is.</p>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>Annuleren</Button>
          <Button type="submit" loading={save.pending}>{item ? (item.status === "INFO_NEEDED" ? "Aanvullen en opnieuw indienen" : "Opslaan") : "Indienen"}</Button>
        </div>
      </form>
    </Modal>
  );
}

// ───────────────────────── Verwerken (Arshed) ─────────────────────────

const DECISION_LABEL: Partial<Record<LooseStatusKey, string>> = {
  IN_REVIEW: "Ter beoordeling", APPROVED: "Goedkeuren als declarabel", NON_BILLABLE: "Goedkeuren als niet-declarabel", IN_CONTRACT: "Binnen contract / urenbudget verwerken",
  INFO_NEEDED: "Aanvullende informatie opvragen", REJECTED: "Afwijzen",
};

function ProcessModal({ item, onClose, rates, clients, projects, processor }: { item: LooseItem; onClose: () => void; rates: (Opt & { isDefault: boolean })[]; clients: (Opt & { rateId: string | null })[]; projects: Opt[]; processor: boolean }) {
  const router = useRouter();
  const decisions = LOOSE_DECISIONS[item.status];
  const locked = !decisions.length;
  const [status, setStatus] = useState<LooseStatusKey>(decisions.includes("APPROVED") ? "APPROVED" : item.status);
  const [clientId, setClientId] = useState(item.clientId ?? "");
  const clientRate = clients.find((c) => c.value === clientId)?.rateId;
  const defaultRate = item.rateId ?? clientRate ?? rates.find((r) => r.isDefault)?.value ?? "";
  const save = useFormAction(processLooseAction, { onSuccess: () => { onClose(); router.refresh(); } });
  const err = save.fieldError;
  return (
    <Modal open onClose={onClose} size="lg" title={`${formatLooseNumber(item.number)} · ${formatHours(item.minutes)} uur`} description={`${item.user.name} · ${fmtDay(item.date)}`}>
      <div className="space-y-4">
        <dl className="grid gap-x-4 gap-y-2 rounded-md bg-surface-2/50 p-3 text-[13px] sm:grid-cols-[9rem_1fr]">
          <dt className="text-muted">Werkzaamheden</dt><dd className="whitespace-pre-line">{item.description}</dd>
          <dt className="text-muted">Klant</dt><dd>{item.client?.name ?? "Intern / nog in te delen"}{item.project ? ` · ${item.project.name}` : ""}</dd>
          {item.reason && <><dt className="text-muted">Waarom los</dt><dd>{item.reason}</dd></>}
          <dt className="text-muted">Prijsafspraak</dt><dd>{item.priceAgreed ? item.priceAgreement : "Nee"}</dd>
          {item.notes && <><dt className="text-muted">Opmerkingen</dt><dd className="whitespace-pre-line">{item.notes}</dd></>}
          <dt className="text-muted">Status</dt><dd><Badge tone={LOOSE_STATUS[item.status].tone}>{LOOSE_STATUS[item.status].label}</Badge>{item.invoiceNumber ? ` · ${formatInvoiceNumber(item.invoiceNumber)}` : ""}{item.reviewNote ? <span className="ml-2 text-muted">{item.reviewNote}</span> : null}</dd>
          {processor && item.valueCents ? <><dt className="text-muted">Waarde</dt><dd>{formatCents(item.valueCents)} ({formatHours(item.billableMinutes ?? item.minutes)} u × {item.rateName}{item.discountPercent ? `, −${item.discountPercent}%` : ""})</dd></> : null}
        </dl>

        {processor && !locked && (
          <form onSubmit={save.onSubmit} noValidate className="space-y-4">
            <input type="hidden" name="id" value={item.id} />
            <fieldset>
              <legend className="mb-1.5 text-[13px] font-medium">Besluit</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {[...new Set([...decisions, ...(item.status === "APPROVED" ? (["APPROVED"] as LooseStatusKey[]) : [])])].map((d) => (
                  <label key={d} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-[13px]", status === d ? "border-accent bg-accent-soft text-accent" : "border-border")}>
                    <input type="radio" name="status" value={d} checked={status === d} onChange={() => setStatus(d)} className="accent-[var(--accent)]" />
                    {d === item.status ? "Status houden (alleen corrigeren)" : DECISION_LABEL[d]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="clientId" label="Klant" value={clientId} onChange={(e) => setClientId(e.target.value)} error={err("clientId")} options={[{ value: "", label: "Nog geen klant" }, ...clients]} />
              <SelectField name="projectId" label="Koppelen aan project" defaultValue={item.projectId ?? ""} error={err("projectId")} options={[{ value: "", label: "Geen project" }, ...projects]} />
            </div>
            {(status === "APPROVED") && (
              <div className="grid gap-4 sm:grid-cols-3">
                <SelectField key={clientId} name="rateId" label="Uurtarief" defaultValue={defaultRate} error={err("rateId")} options={[{ value: "", label: rates.length ? "Kies…" : "Nog geen tarieven" }, ...rates]}
                  hint={clientRate ? "Klanttarief voorgeselecteerd" : undefined} />
                <TextField name="billable" label="Te factureren uren" defaultValue={formatHM(item.billableMinutes ?? item.minutes)} error={err("billable")} hint="Corrigeren blijft zichtbaar in de historie" />
                <TextField name="discount" label="Korting (%)" defaultValue={item.discountPercent?.toString() ?? ""} error={err("discount")} inputMode="numeric" />
              </div>
            )}
            <TextAreaField name="note" label={status === "INFO_NEEDED" ? "Welke informatie ontbreekt?" : status === "REJECTED" ? "Toelichting bij afwijzen" : status === "IN_CONTRACT" ? "Binnen welk contract of budget?" : "Toelichting (optioneel)"}
              rows={2} required={status === "INFO_NEEDED" || status === "REJECTED"} error={err("note")} />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={onClose}>Annuleren</Button>
              <Button type="submit" loading={save.pending}>Verwerken</Button>
            </div>
          </form>
        )}
        {processor && locked && <p className="text-[13px] text-muted">Deze uren zitten in een facturatieverzoek. Wijzigen kan pas na annuleren van dat verzoek.</p>}

        {item.events.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">Historie</p>
            <ol className="space-y-2 text-[13px]" aria-label="Historie">
              {item.events.map((e) => <li key={e.id}><span>{e.summary}</span> <span className="text-xs text-muted">· {formatDateTime(e.at)} · {e.actor}</span></li>)}
            </ol>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ───────────────────────── Pagina ─────────────────────────

export function LoosePage({ processor, canInvoice, canSubmit, tab, group, openId, openNew, items, timeOptions, tabs, stats, rates, clients, invoiceRequests }: {
  processor: boolean; canInvoice: boolean; canSubmit: boolean; tab: string; group: string; openId: string | null; openNew: boolean; items: LooseItem[];
  timeOptions: TimeFormOptions | null; tabs: { key: string; label: string; count: number }[];
  stats: { open: number; info: number; toInvoiceMinutes: number; toInvoiceCents: number; openValueCents: number } | null;
  rates: (Opt & { isDefault: boolean })[]; clients: (Opt & { rateId: string | null })[]; invoiceRequests: InvoiceReq[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(openNew);
  const [editing, setEditing] = useState<LooseItem | null>(null);
  // Het geopende item wordt vastgehouden: na verwerken kan het uit de lijst verdwijnen,
  // maar het venster moet blijven tot het zelf sluit (anders gaat de bevestiging verloren).
  const [openItem, setOpenItem] = useState<LooseItem | null>(() => items.find((i) => i.id === openId) ?? null);
  const setOpened = (id: string | null) => setOpenItem(id ? items.find((i) => i.id === id) ?? null : null);
  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k); }
    p.delete("open"); p.delete("nieuw");
    router.replace(`${pathname}?${p}`, { scroll: false });
  };
  const groups = useMemo(() => {
    if (group === "geen") return [{ key: "", label: "", items }];
    const keyOf = (i: LooseItem) => (group === "medewerker" ? i.user.name : group === "klant" ? i.client?.name ?? "Intern / nog in te delen" : i.month);
    const map = new Map<string, LooseItem[]>();
    for (const i of items) map.set(keyOf(i), [...(map.get(keyOf(i)) ?? []), i]);
    return [...map.entries()].map(([k, list]) => ({ key: k, label: group === "maand" ? formatMonth(k) : k, items: list })).sort((a, b) => (group === "maand" ? b.key.localeCompare(a.key) : a.label.localeCompare(b.label, "nl")));
  }, [items, group]);

  // Facturatie: goedgekeurde uren per klant en maand
  const billing = useMemo(() => {
    if (tab !== "goedgekeurd") return [];
    const map = new Map<string, LooseItem[]>();
    for (const i of items.filter((x) => x.status === "APPROVED" && x.client)) map.set(`${i.client!.id}|${i.month}`, [...(map.get(`${i.client!.id}|${i.month}`) ?? []), i]);
    return [...map.entries()].map(([k, list]) => ({ key: k, clientId: list[0].client!.id, client: list[0].client!.name, month: list[0].month, items: list }));
  }, [items, tab]);
  const [picked, setPicked] = useState<Record<string, Set<string>>>({});

  const row = (i: LooseItem) => (
    <li key={i.id}>
      <button type="button" onClick={() => setOpened(i.id)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-surface-2/60">
        {processor && <Avatar name={i.user.name} src={i.user.avatar} size="sm" />}
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px]">{i.description}</span>
          <span className="block text-xs text-muted">{formatLooseNumber(i.number)} · {fmtDay(i.date)} · {i.client?.name ?? "Intern / nog in te delen"}{processor ? ` · ${i.user.name}` : ""}{i.priceAgreed ? " · prijsafspraak" : ""}</span>
          {i.status === "INFO_NEEDED" && i.reviewNote && <span className="mt-1 block rounded bg-warning-soft px-2 py-1 text-xs">Gevraagd: {i.reviewNote}</span>}
          {i.status === "REJECTED" && i.reviewNote && <span className="mt-1 block rounded bg-danger-soft px-2 py-1 text-xs text-danger">Afgewezen: {i.reviewNote}</span>}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="tabular text-[13.5px] font-medium">{formatHM(i.minutes)}{i.billableMinutes != null && i.billableMinutes !== i.minutes ? <span className="ml-1 text-xs text-muted">→ {formatHM(i.billableMinutes)}</span> : null}</span>
          <Badge tone={LOOSE_STATUS[i.status].tone}>{LOOSE_STATUS[i.status].label}</Badge>
          {processor && i.valueCents ? <span className="text-xs text-muted">{formatCents(i.valueCents)}</span> : null}
        </span>
      </button>
    </li>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {processor ? (
          <FilterBar>
            {tabs.map((t) => <FilterChip key={t.key} active={tab === t.key} count={t.count} onClick={() => go({ tab: t.key === "nieuw" ? "" : t.key })}>{t.label}</FilterChip>)}
          </FilterBar>
        ) : <p className="text-[13px] text-muted">Je ziet hier de status van je eigen losse uren. Bedragen en tarieven blijven bij de administratie.</p>}
        {canSubmit && <Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4" />Losse uren registreren</Button>}
      </div>

      {stats && (
        <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="px-4 py-3"><dt className="text-xs text-muted">Te verwerken</dt><dd className="text-2xl font-semibold tabular">{stats.open}</dd></Card>
          <Card className="px-4 py-3"><dt className="text-xs text-muted">Wacht op info</dt><dd className={cn("text-2xl font-semibold tabular", stats.info && "text-warning")}>{stats.info}</dd></Card>
          <Card className="px-4 py-3"><dt className="text-xs text-muted">Nog te factureren</dt><dd className="text-2xl font-semibold tabular">{formatHours(stats.toInvoiceMinutes)} u</dd><dd className="text-xs text-muted">{formatCents(stats.toInvoiceCents)}</dd></Card>
          <Card className="px-4 py-3"><dt className="text-xs text-muted">Openstaande facturatiewaarde</dt><dd className="text-2xl font-semibold tabular">{formatCents(stats.openValueCents, { rounded: true })}</dd><dd className="text-xs text-muted">excl. btw</dd></Card>
        </dl>
      )}

      {tab === "goedgekeurd" && canInvoice && billing.length > 0 && (
        <Card className="mb-5">
          <CardHeader title="Klaarzetten voor facturatie" description="Goedgekeurde uren per klant en maand. Verschillende uurtarieven worden apart berekend; uren kunnen nooit twee keer gefactureerd worden." />
          <ul className="divide-y divide-border border-t border-border" aria-label="Te factureren per klant">
            {billing.map((b) => {
              const sel = picked[b.key] ?? new Set(b.items.map((i) => i.id));
              const chosen = b.items.filter((i) => sel.has(i.id));
              const calc = invoiceLines(chosen.map((i) => ({ minutes: i.billableMinutes ?? i.minutes, rateCents: i.rateCents ?? 0, discountPercent: i.discountPercent, rateName: i.rateName ?? "Tarief" })));
              return (
                <li key={b.key} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[14px] font-medium">{b.client} – {formatMonth(b.month)}</p>
                    <Button size="sm" disabled={!chosen.length || pending} onClick={() => start(async () => {
                      const r = await createInvoiceRequestAction(b.clientId, chosen.map((i) => i.id), "");
                      toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh();
                    })}><Receipt className="size-4" />Facturatieverzoek maken ({formatCents(calc.totalCents)})</Button>
                  </div>
                  <table className="mt-2 w-full text-[13px]">
                    <caption className="sr-only">{b.client} {formatMonth(b.month)}</caption>
                    <thead><tr className="text-left text-xs text-muted"><th className="w-6" /><th className="py-1 font-medium">Werkzaamheden</th><th className="py-1 font-medium">Medewerker</th><th className="py-1 text-right font-medium">Uren</th></tr></thead>
                    <tbody>
                      {b.items.map((i) => (
                        <tr key={i.id} className="border-t border-border">
                          <td className="py-1.5"><input type="checkbox" checked={sel.has(i.id)} aria-label={`${i.description} meenemen`} className="accent-[var(--accent)]"
                            onChange={() => setPicked((p) => { const n = new Set(sel); if (n.has(i.id)) n.delete(i.id); else n.add(i.id); return { ...p, [b.key]: n }; })} /></td>
                          <td className="py-1.5">{i.description}</td><td className="py-1.5 text-muted">{i.user.name}</td><td className="tabular py-1.5 text-right">{formatHours(i.billableMinutes ?? i.minutes)}</td>
                        </tr>
                      ))}
                      {calc.lines.map((l, n) => (
                        <tr key={`l${n}`} className="border-t border-border text-muted"><td /><td colSpan={2} className="py-1.5">{formatHours(l.minutes)} u × {l.rateName} ({formatCents(l.rateCents)}){l.discountPercent ? ` −${l.discountPercent}%` : ""}</td><td className="tabular py-1.5 text-right">{formatCents(l.cents)}</td></tr>
                      ))}
                      <tr className="border-t border-border font-medium"><td /><td colSpan={2} className="py-1.5">Totaal excl. btw</td><td className="tabular py-1.5 text-right">{formatHours(calc.totalMinutes)} u · {formatCents(calc.totalCents)}</td></tr>
                    </tbody>
                  </table>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card>
        {processor && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <span className="text-[13px] text-muted">{items.length} registraties</span>
            <label className="flex items-center gap-2 text-[13px]"><span className="text-muted">Groeperen</span>
              <select value={group} onChange={(e) => go({ groep: e.target.value === "geen" ? "" : e.target.value })} aria-label="Groeperen"
                className="h-8 rounded-md border border-border bg-surface pl-2 pr-7 text-[13px]">
                <option value="geen">Niet groeperen</option><option value="medewerker">Per medewerker</option><option value="klant">Per klant</option><option value="maand">Per maand</option>
              </select>
            </label>
          </div>
        )}
        {items.length === 0 ? (
          <EmptyState icon={processor ? Inbox : FileText} title={processor ? "Niets in dit overzicht" : "Nog geen losse uren"} description={processor ? "Nieuwe registraties verschijnen hier automatisch." : "Klein klusje voor een klant buiten een project? Registreer het hier, dan wordt het niet vergeten bij de facturatie."} />
        ) : groups.map((g) => (
          <section key={g.key || "all"} aria-label={g.label || "Registraties"}>
            {g.label && <h3 className="flex justify-between border-t border-border bg-surface-2/40 px-4 py-1.5 text-[12px] font-semibold"><span>{g.label}</span><span className="tabular text-muted">{formatHM(g.items.reduce((s, i) => s + i.minutes, 0))}</span></h3>}
            <ul className="divide-y divide-border border-t border-border" aria-label={g.label ? `Losse uren ${g.label}` : "Losse uren"}>{g.items.map(row)}</ul>
          </section>
        ))}
      </Card>

      {processor && canInvoice && invoiceRequests.length > 0 && (
        <Card className="mt-5">
          <CardHeader title="Facturatieverzoeken" description="Voorbereid voor de boekhouding. De volledige facturatie volgt in fase 15." />
          <ul className="divide-y divide-border border-t border-border" aria-label="Facturatieverzoeken">
            {invoiceRequests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[13.5px]">
                <span className="min-w-0 flex-1"><span className="font-medium">{formatInvoiceNumber(r.number)}</span> · {r.client} · {formatMonth(r.period)} <span className="text-xs text-muted">({[r.count && `${r.count} registraties`, r.lineCount && `${r.lineCount} ${r.hosting ? "verlenging" : "contractregels"}`].filter(Boolean).join(", ")})</span>
                  {r.contract && <> · <Link href={`/sales/contracten/${r.contract.id}`} className="text-xs hover:text-accent">{contractCode(r.contract.number)}</Link></>}
                  {r.hosting && <> · <Link href={`/werkplekken/hosting/${r.hosting.id}`} className="text-xs hover:text-accent">{r.hosting.name}</Link></>}</span>
                <span className="tabular font-medium">{formatCents(r.totalCents)}</span>
                <Badge tone={INVOICE_REQUEST_STATUS[r.status].tone}>{INVOICE_REQUEST_STATUS[r.status].label}</Badge>
                {r.status === "OPEN" && <><Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { const x = await invoiceStatusAction(r.id, "INVOICED"); toast(x.message, x.ok ? "success" : "error"); router.refresh(); })}>Gefactureerd</Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const x = await invoiceStatusAction(r.id, "CANCELLED"); toast(x.message, x.ok ? "success" : "error"); router.refresh(); })}>Annuleren</Button></>}
                {r.status === "INVOICED" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { const x = await invoiceStatusAction(r.id, "PAID"); toast(x.message, x.ok ? "success" : "error"); router.refresh(); })}>Betaald</Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {timeOptions && <LooseFormModal key={adding ? "new-open" : "new"} open={adding} onClose={() => setAdding(false)} options={timeOptions} />}
      {timeOptions && editing && <LooseFormModal key={editing.id} open onClose={() => setEditing(null)} item={editing} options={timeOptions} />}
      {openItem && (
        processor
          ? <ProcessModal item={openItem} onClose={() => setOpened(null)} rates={rates} clients={clients} projects={timeOptions?.projects ?? []} processor />
          : (
            <Modal open onClose={() => setOpened(null)} title={`${formatLooseNumber(openItem.number)} · ${formatHours(openItem.minutes)} uur`} description={fmtDay(openItem.date)}
              footer={looseEditableByOwner(openItem.status) && timeOptions ? <Button onClick={() => { setEditing(openItem); setOpened(null); }}><Pencil className="size-4" />{openItem.status === "INFO_NEEDED" ? "Aanvullen" : "Aanpassen"}</Button> : undefined}>
              <p className="text-[13.5px]">{openItem.description}</p>
              <p className="mt-2"><Badge tone={LOOSE_STATUS[openItem.status].tone}>{LOOSE_STATUS[openItem.status].label}</Badge>{openItem.reviewNote && <span className="ml-2 text-[13px] text-muted">{openItem.reviewNote}</span>}</p>
              {openItem.events.length > 0 && <ol className="mt-4 space-y-1.5 text-[13px]" aria-label="Historie">{openItem.events.map((e) => <li key={e.id}>{e.summary} <span className="text-xs text-muted">· {formatDateTime(e.at)}</span></li>)}</ol>}
              {!looseEditableByOwner(openItem.status) && <p className="mt-3 text-xs text-muted">Verwerkt door de administratie; aanpassen is niet meer mogelijk. <Link href="/meldingen" className="text-accent hover:underline">Meldingen</Link></p>}
            </Modal>
          )
      )}
    </>
  );
}
