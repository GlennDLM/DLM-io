"use client";

import { useState } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import type { OnboardingFormOptions } from "@/server/onboarding";

export type OnboardingHeader = { title: string; clientId: string; contractId: string; projectId: string; ownerId: string; dueDate: string; intro: string };

/** Gegevens van een traject; contract en project worden gefilterd op de gekozen klant. */
export function OnboardingFields({ v, options, err, withClient }: { v: OnboardingHeader; options: OnboardingFormOptions; err: (n: string) => string | undefined; withClient: boolean }) {
  const [clientId, setClientId] = useState(v.clientId);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField name="title" label="Titel" required defaultValue={v.title} error={err("title")} placeholder="Bijv. Onboarding website en SEO" containerClassName="sm:col-span-2" />
      {withClient && <SelectField name="clientId" label="Klant" required value={clientId} onChange={(e) => setClientId(e.target.value)} options={[{ value: "", label: "Kies een klant" }, ...options.clients]} error={err("clientId")} />}
      <SelectField name="ownerId" label="Verantwoordelijke" defaultValue={v.ownerId} options={[{ value: "", label: "Niemand" }, ...options.staff]} error={err("ownerId")} />
      <SelectField key={`c${clientId}`} name="contractId" label="Contract" defaultValue={v.contractId} options={[{ value: "", label: "Geen" }, ...options.contracts.filter((c) => c.clientId === clientId)]} error={err("contractId")} />
      <SelectField key={`p${clientId}`} name="projectId" label="Project" defaultValue={v.projectId} options={[{ value: "", label: "Geen" }, ...options.projects.filter((p) => p.clientId === clientId)]} error={err("projectId")} hint="Blokkerende onderdelen worden op het project getoond" />
      <TextField name="dueDate" type="date" label="Aanleveren vóór" defaultValue={v.dueDate} error={err("dueDate")} />
      <TextAreaField name="intro" label="Welkomsttekst voor de klant" rows={4} defaultValue={v.intro} error={err("intro")} hint="Leeg = standaardtekst uit Instellingen" containerClassName="sm:col-span-2" />
    </div>
  );
}
