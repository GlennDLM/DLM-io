"use client";

import { useMemo, useState, useTransition } from "react";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatCents } from "@/lib/format";
import { INTERVAL_LABEL, INTERVAL_SUFFIX, SERVICE_CATEGORIES, type Interval } from "@/lib/sales";
import type { ServiceRow } from "@/server/services";
import { deleteServiceAction, saveServiceAction } from "../actions";

type Row = ServiceRow & { tiersText: string };
type Opt = { value: string; label: string };
const cents = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));

function ServiceForm({ s, onDone, disciplines, templates, onboardingTemplates, showCost, defaultVat }: { s: Row | null; onDone: () => void; disciplines: Opt[]; templates: Opt[]; onboardingTemplates: Opt[]; showCost: boolean; defaultVat: number }) {
  const { onSubmit, pending, fieldError: err } = useFormAction(saveServiceAction, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <TextField name="name" label="Dienstnaam" required defaultValue={s?.name} error={err("name")} containerClassName="sm:col-span-2" />
      <div>
        <TextField name="category" label="Categorie" required list="service-categories" defaultValue={s?.category} error={err("category")} />
        <datalist id="service-categories">{SERVICE_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      <SelectField name="interval" label="Facturatie" defaultValue={s?.interval ?? "ONCE"} options={Object.entries(INTERVAL_LABEL).map(([value, label]) => ({ value, label }))} />
      <TextAreaField name="description" label="Omschrijving" rows={3} defaultValue={s?.description ?? ""} error={err("description")} containerClassName="sm:col-span-2" hint="Komt standaard op de offerteregel" />
      <TextField name="price" label="Verkoopprijs (€, excl. btw)" inputMode="decimal" required defaultValue={cents(s?.priceCents ?? null)} error={err("price")} />
      <TextField name="unit" label="Per" defaultValue={s?.unit ?? "stuk"} error={err("unit")} hint="stuk, uur, maand, pagina …" />
      {showCost && <TextField name="cost" label="Inkoopprijs (€, optioneel)" inputMode="decimal" defaultValue={cents(s?.costCents ?? null)} error={err("cost")} hint="Alleen zichtbaar voor beheer en financiën" />}
      <SelectField name="vatRate" label="Btw-tarief" defaultValue={String(s?.vatRate ?? defaultVat)} options={[{ value: "21", label: "21%" }, { value: "9", label: "9%" }, { value: "0", label: "0% / vrijgesteld" }]} />
      <TextField name="estimatedHours" label="Geschat aantal uren (per eenheid)" inputMode="decimal" defaultValue={s?.estimatedMinutes ? String(s.estimatedMinutes / 60).replace(".", ",") : ""} error={err("estimatedHours")} />
      <SelectField name="disciplineId" label="Verantwoordelijk vakgebied" defaultValue={s?.discipline?.id ?? ""} options={[{ value: "", label: "Geen" }, ...disciplines]} error={err("disciplineId")} />
      <SelectField name="projectTemplateId" label="Standaard projecttemplate" defaultValue={s?.projectTemplate?.id ?? ""} options={[{ value: "", label: "Geen" }, ...templates]} error={err("projectTemplateId")} hint="Gebruikt bij een project vanuit een geaccepteerde offerte" />
      <SelectField name="onboardingTemplateId" label="Onboardingtemplate" defaultValue={s?.onboardingTemplate?.id ?? ""} options={[{ value: "", label: "Geen" }, ...onboardingTemplates]} error={err("onboardingTemplateId")} hint="Wat we van de klant nodig hebben; gebruikt bij overdracht naar uitvoering" />
      <TextAreaField name="tiers" label="Staffels (optioneel)" rows={3} defaultValue={s?.tiersText ?? ""} error={err("tiers")} placeholder={"10: 85,00\n25: 75,00"} hint="Per regel: vanaf aantal, prijs per eenheid" />
      <TextAreaField name="terms" label="Voorwaarden bij deze dienst" rows={3} defaultValue={s?.terms ?? ""} error={err("terms")} />
      <TextField name="sortOrder" type="number" min={0} label="Volgorde" defaultValue={s?.sortOrder ?? 100} />
      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={s?.isActive ?? true} className="size-4 accent-[var(--accent)]" />Beschikbaar voor offertes</label>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" type="button" onClick={onDone} disabled={pending}>Annuleren</Button>
        <Button type="submit" loading={pending}>{s ? "Wijzigingen opslaan" : "Dienst toevoegen"}</Button>
      </div>
    </form>
  );
}

export function ServicesManager({ services, disciplines, templates, onboardingTemplates, canCreate, canEdit, canDelete, showCost, defaultVat }: {
  services: Row[]; disciplines: Opt[]; templates: Opt[]; onboardingTemplates: Opt[]; canCreate: boolean; canEdit: boolean; canDelete: boolean; showCost: boolean; defaultVat: number;
}) {
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [snap, setSnap] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const categories = useMemo(() => [...new Set(services.map((s) => s.category))].sort(), [services]);
  const list = services.filter((s) => (!cat || s.category === cat) && (!q || `${s.name} ${s.description ?? ""} ${s.category}`.toLowerCase().includes(q.toLowerCase())));
  const groups = [...new Set(list.map((s) => s.category))].sort();

  return (
    <div className="space-y-4">
      <FilterBar end={canCreate && <Button size="sm" onClick={() => { setSnap(null); setEditing("new"); }}><Plus className="size-4" />Dienst toevoegen</Button>}>
        <SearchInput placeholder="Zoek een dienst…" aria-label="Diensten zoeken" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-64" />
        <FilterChip active={!cat} onClick={() => setCat(null)} count={services.length}>Alles</FilterChip>
        {categories.map((c) => <FilterChip key={c} active={cat === c} onClick={() => setCat(cat === c ? null : c)} count={services.filter((s) => s.category === c).length}>{c}</FilterChip>)}
      </FilterBar>

      {services.length === 0 ? (
        <Card><EmptyState icon={Package} title="Nog geen diensten" description="Leg de diensten van De Leo Media vast met prijs, btw en facturatie. Ze zijn daarna te kiezen in de offertebouwer." action={canCreate ? <Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" />Eerste dienst toevoegen</Button> : undefined} /></Card>
      ) : groups.map((g) => (
        <Card key={g}>
          <h2 className="border-b border-border px-5 py-3 text-[13px] font-semibold">{g}</h2>
          <ul className="divide-y divide-border" aria-label={`Diensten ${g}`}>
            {list.filter((s) => s.category === g).map((s) => (
              <li key={s.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.name}</span>
                    {!s.isActive && <Badge>Niet beschikbaar</Badge>}
                    {s.interval !== "ONCE" && <Badge tone="accent">{INTERVAL_LABEL[s.interval as Interval]}</Badge>}
                    {s.tiers.length > 0 && <Badge>Staffels</Badge>}
                  </div>
                  {s.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{s.description}</p>}
                  <p className="mt-1 text-[12.5px] text-muted">
                    {[s.discipline?.name, s.estimatedMinutes ? `± ${String(s.estimatedMinutes / 60).replace(".", ",")} uur` : null, s.projectTemplate ? `Template: ${s.projectTemplate.name}` : null, s.onboardingTemplate ? `Onboarding: ${s.onboardingTemplate.name}` : null, `btw ${s.vatRate}%`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="text-right">
                  <div className="tabular font-semibold">{formatCents(s.priceCents)}<span className="text-[12.5px] font-normal text-muted"> / {s.unit}{INTERVAL_SUFFIX[s.interval as Interval]}</span></div>
                  {showCost && s.costCents !== null && <div className="tabular text-[12px] text-muted">inkoop {formatCents(s.costCents)}</div>}
                </div>
                <div className="flex gap-1">
                  {canEdit && <Button variant="ghost" size="sm" aria-label={`${s.name} bewerken`} onClick={() => { setSnap(s); setEditing(s); }}><Pencil className="size-3.5" /></Button>}
                  {canDelete && <Button variant="ghost" size="sm" aria-label={`${s.name} verwijderen`} onClick={() => setDeleting(s)}><Trash2 className="size-3.5" /></Button>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Dienst toevoegen" : "Dienst bewerken"} size="lg">
        {editing && <ServiceForm key={editing === "new" ? "new" : editing.id} s={editing === "new" ? null : snap} onDone={() => setEditing(null)} disciplines={disciplines} templates={templates} onboardingTemplates={onboardingTemplates} showCost={showCost} defaultVat={defaultVat} />}
      </Modal>
      <ConfirmDialog open={!!deleting} title="Dienst verwijderen?" confirmLabel="Verwijderen" loading={pending}
        description={<>“{deleting?.name}” is daarna niet meer te kiezen. Bestaande offertes behouden hun regels en bedragen.</>}
        onCancel={() => setDeleting(null)}
        onConfirm={() => start(async () => { const r = await deleteServiceAction(deleting!.id); toast(r.message, r.ok ? "success" : "error"); setDeleting(null); })} />
    </div>
  );
}
