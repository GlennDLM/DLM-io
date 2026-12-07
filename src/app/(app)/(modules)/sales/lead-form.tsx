"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { LEAD_SOURCES, OPPORTUNITY_TYPES } from "@/lib/sales";
import type { LeadFormOptions } from "@/server/sales";
import { saveLeadAction } from "./actions";

export type LeadValues = {
  id?: string; kind: "LEAD" | "OPPORTUNITY"; title: string; companyName: string | null; contactName: string | null; email: string | null; phone: string | null;
  website: string | null; city: string | null; kvkNumber: string | null; source: string | null; opportunityType: string | null; serviceIds: string[];
  description: string | null; ownerId: string | null; stageId: string; valueCents: number | null; probability: number | null; followUpAt: string | null; clientId: string | null;
  converted?: boolean;
};

const cents = (c: number | null) => (c === null ? "" : String(c / 100).replace(".", ","));

export function LeadForm({ lead, options, defaults, onDone }: { lead?: LeadValues; options: LeadFormOptions; defaults?: Partial<LeadValues>; onDone: (id?: string) => void }) {
  const router = useRouter();
  const v: Partial<LeadValues> = lead ?? defaults ?? {};
  const [kind, setKind] = useState<"LEAD" | "OPPORTUNITY">(v.kind ?? "LEAD");
  const { onSubmit, pending, fieldError: err } = useFormAction(saveLeadAction, {
    onSuccess: (s) => { onDone(s.data?.id); if (!lead && s.data?.id) router.push(`/sales/leads/${s.data.id}`); else router.refresh(); },
  });
  const lockKind = !!lead?.converted || !!defaults?.clientId;
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {lead?.id && <input type="hidden" name="id" value={lead.id} />}
      <input type="hidden" name="kind" value={kind} />
      {!lockKind && (
        <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Soort">
          {(["LEAD", "OPPORTUNITY"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={`rounded-md border px-3 py-1.5 text-[13px] ${kind === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted"}`}>
              {k === "LEAD" ? "Nieuwe lead" : "Kans bij bestaande klant"}
            </button>
          ))}
        </div>
      )}
      <TextField name="title" label={kind === "LEAD" ? "Interesse" : "Kans"} required defaultValue={v.title} error={err("title")} placeholder={kind === "LEAD" ? "Bijv. nieuwe website en SEO" : "Bijv. website vernieuwen"} containerClassName="sm:col-span-2" />
      {kind === "OPPORTUNITY" ? (
        <>
          {defaults?.clientId ? <input type="hidden" name="clientId" value={defaults.clientId} />
            : <SelectField name="clientId" label="Klant" required defaultValue={v.clientId ?? ""} options={[{ value: "", label: "Kies een klant" }, ...options.clients]} error={err("clientId")} />}
          <div>
            <TextField name="opportunityType" label="Soort kans" list="opportunity-types" defaultValue={v.opportunityType ?? ""} error={err("opportunityType")} />
            <datalist id="opportunity-types">{OPPORTUNITY_TYPES.map((o) => <option key={o} value={o} />)}</datalist>
          </div>
          <TextField name="contactName" label="Contactpersoon" defaultValue={v.contactName ?? ""} error={err("contactName")} />
        </>
      ) : (
        <>
          <TextField name="companyName" label="Bedrijfsnaam" defaultValue={v.companyName ?? ""} error={err("companyName")} />
          <TextField name="contactName" label="Contactpersoon" defaultValue={v.contactName ?? ""} error={err("contactName")} />
          <TextField name="email" type="email" label="E-mailadres" defaultValue={v.email ?? ""} error={err("email")} />
          <TextField name="phone" type="tel" label="Telefoonnummer" defaultValue={v.phone ?? ""} error={err("phone")} />
          <TextField name="website" label="Website" defaultValue={v.website ?? ""} error={err("website")} />
          <TextField name="city" label="Plaats" defaultValue={v.city ?? ""} error={err("city")} />
          <TextField name="kvkNumber" label="KvK-nummer" inputMode="numeric" defaultValue={v.kvkNumber ?? ""} error={err("kvkNumber")} />
          <div>
            <TextField name="source" label="Herkomst" list="lead-sources" defaultValue={v.source ?? ""} error={err("source")} />
            <datalist id="lead-sources">{LEAD_SOURCES.map((o) => <option key={o} value={o} />)}</datalist>
          </div>
        </>
      )}
      <TextField name="value" label="Verwachte waarde (€, excl. btw)" inputMode="decimal" defaultValue={cents(v.valueCents ?? null)} error={err("value")} />
      <TextField name="probability" type="number" min={0} max={100} label="Verkoopkans (%)" defaultValue={v.probability ?? ""} error={err("probability")} hint="Leeg = standaard van de fase" />
      <TextField name="followUpAt" type="date" label="Opvolgen op" defaultValue={v.followUpAt ?? ""} error={err("followUpAt")} />
      {!lead && <SelectField name="stageId" label="Fase" defaultValue={v.stageId ?? options.stages[0]?.value} options={options.stages.filter((s) => s.kind === "OPEN")} error={err("stageId")} />}
      {options.canAssign
        ? <SelectField name="ownerId" label="Verantwoordelijke" defaultValue={v.ownerId ?? options.meId} options={options.staff} error={err("ownerId")} />
        : v.ownerId ? <input type="hidden" name="ownerId" value={v.ownerId} /> : null}
      {options.services.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium">Interesse in diensten</legend>
          <div className="flex max-h-32 flex-wrap gap-x-4 gap-y-1.5 overflow-auto">
            {options.services.map((s) => <label key={s.value} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" name="serviceIds" value={s.value} defaultChecked={v.serviceIds?.includes(s.value)} className="size-4 accent-[var(--accent)]" />{s.label}</label>)}
          </div>
        </fieldset>
      )}
      <TextAreaField name="description" label="Toelichting" rows={3} defaultValue={v.description ?? ""} error={err("description")} containerClassName="sm:col-span-2" />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" type="button" onClick={() => onDone()} disabled={pending}>Annuleren</Button>
        <Button type="submit" loading={pending}>{lead ? "Opslaan" : kind === "LEAD" ? "Lead aanmaken" : "Kans signaleren"}</Button>
      </div>
    </form>
  );
}

/** Knop + modal voor een nieuwe lead of kans. */
export function NewLeadButton({ options, defaults, label = "Nieuwe lead", openInitially = false, size = "sm", variant = "primary" }: {
  options: LeadFormOptions; defaults?: Partial<LeadValues>; label?: string; openInitially?: boolean; size?: "sm" | "md"; variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(openInitially);
  const opportunity = defaults?.kind === "OPPORTUNITY";
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}><Plus className="size-4" />{label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={opportunity ? "Kans signaleren" : "Nieuwe lead"} size="lg">
        {open && <LeadForm options={options} defaults={defaults} onDone={() => setOpen(false)} />}
      </Modal>
    </>
  );
}
