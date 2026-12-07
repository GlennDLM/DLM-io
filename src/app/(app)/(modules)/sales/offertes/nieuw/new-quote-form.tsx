"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";
import { createQuoteAction } from "../../actions";

type Opt = { value: string; label: string };
type Initial = { title: string; leadId: string; clientId: string; contactName: string; contactEmail: string; validUntil: string; paymentTermDays: number; intro: string; terms: string };

export function NewQuoteForm({ clients, leads, staff, meId, initial }: { clients: Opt[]; leads: Opt[]; staff: Opt[]; meId: string; initial: Initial }) {
  const [forWhom, setForWhom] = useState<"client" | "lead">(initial.leadId ? "lead" : "client");
  const { onSubmit, pending, fieldError: err } = useFormAction(createQuoteAction);
  return (
    <Card className="max-w-3xl p-5">
      <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Titel van de offerte" required defaultValue={initial.title} error={err("title")} placeholder="Bijv. Nieuwe website en SEO" containerClassName="sm:col-span-2" />
        <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Offerte voor">
          {([["client", "Bestaande klant"], ["lead", "Lead"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={forWhom === k} onClick={() => setForWhom(k)}
              className={`rounded-md border px-3 py-1.5 text-[13px] ${forWhom === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted"}`}>{l}</button>
          ))}
        </div>
        {forWhom === "client"
          ? <SelectField name="clientId" label="Klant" required defaultValue={initial.clientId} options={[{ value: "", label: "Kies een klant" }, ...clients]} error={err("clientId")} />
          : <SelectField name="leadId" label="Lead" required defaultValue={initial.leadId} options={[{ value: "", label: "Kies een lead" }, ...leads]} error={err("leadId") ?? err("clientId")} />}
        <SelectField name="ownerId" label="Verantwoordelijke" defaultValue={meId} options={staff} />
        <TextField name="contactName" label="Ter attentie van" defaultValue={initial.contactName} error={err("contactName")} />
        <TextField name="contactEmail" type="email" label="E-mailadres ontvanger" defaultValue={initial.contactEmail} error={err("contactEmail")} hint="Hierheen gaat de offerte bij versturen" />
        <TextField name="validUntil" type="date" label="Geldig tot en met" required defaultValue={initial.validUntil} error={err("validUntil")} />
        <TextField name="paymentTermDays" type="number" min={0} max={120} label="Betaaltermijn (dagen)" defaultValue={initial.paymentTermDays} error={err("paymentTermDays")} />
        <TextAreaField name="intro" label="Inleiding" rows={4} defaultValue={initial.intro} error={err("intro")} containerClassName="sm:col-span-2" />
        <TextAreaField name="terms" label="Voorwaarden" rows={4} defaultValue={initial.terms} error={err("terms")} containerClassName="sm:col-span-2" hint="Standaard uit Instellingen → Offertes" />
        <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Offerte aanmaken</Button></div>
      </form>
    </Card>
  );
}
