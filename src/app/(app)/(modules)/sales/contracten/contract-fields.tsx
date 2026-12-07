"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";

type Opt = { value: string; label: string };
export type HeaderValues = {
  title: string; clientId: string; startDate: string; endDate: string; noticeMonths: number; autoRenew: boolean; renewalMonths: string;
  ownerId: string; includedHours: string; includedWork: string; extraRate: string; billingDay: number; autoInvoice: boolean; notes: string;
};

/** Kopgegevens van een contract (gedeeld door "nieuw" en de editor). */
export function ContractFields({ v, clients, staff, err, lockClient }: { v: HeaderValues; clients: Opt[]; staff: Opt[]; err: (n: string) => string | undefined; lockClient?: boolean }) {
  const [autoRenew, setAutoRenew] = useState(v.autoRenew);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField name="title" label="Omschrijving" required defaultValue={v.title} error={err("title")} placeholder="Bijv. Onderhoud website en SEO" containerClassName="sm:col-span-2" />
      <SelectField name="clientId" label="Klant" required defaultValue={v.clientId} disabled={lockClient} options={[{ value: "", label: "Kies een klant" }, ...clients]} error={err("clientId")} />
      {lockClient && <input type="hidden" name="clientId" value={v.clientId} />}
      <SelectField name="ownerId" label="Verantwoordelijke" defaultValue={v.ownerId} options={[{ value: "", label: "Niemand" }, ...staff]} error={err("ownerId")} />
      <TextField name="startDate" type="date" label="Startdatum" required defaultValue={v.startDate} error={err("startDate")} />
      <TextField name="endDate" type="date" label="Einddatum" defaultValue={v.endDate} error={err("endDate")} hint="Leeg = onbepaalde tijd" />
      <TextField name="noticeMonths" type="number" min={0} max={24} label="Opzegtermijn (maanden)" defaultValue={v.noticeMonths} error={err("noticeMonths")} />
      <div className="flex flex-col justify-end gap-2 pb-1">
        <Checkbox name="autoRenew" label="Stilzwijgend verlengen" checked={autoRenew} onChange={(e) => setAutoRenew(e.target.checked)} />
      </div>
      {autoRenew && <TextField name="renewalMonths" type="number" min={1} max={60} label="Verlengen met (maanden)" defaultValue={v.renewalMonths} placeholder="12" error={err("renewalMonths")} hint="Alleen bij een einddatum" />}
      <TextField name="includedHours" inputMode="decimal" label="Inbegrepen uren per maand" defaultValue={v.includedHours} placeholder="Bijv. 8 of 7,5" error={err("includedHours")} />
      <TextField name="extraRate" inputMode="decimal" label="Meerwerktarief per uur (€, excl. btw)" defaultValue={v.extraRate} placeholder="Bijv. 95" error={err("extraRate")} />
      <TextField name="billingDay" type="number" min={1} max={28} label="Facturatiedag in de maand" defaultValue={v.billingDay} error={err("billingDay")} hint="Vanaf deze dag ontstaat het facturatieverzoek" />
      <div className="flex items-end pb-1"><Checkbox name="autoInvoice" label="Facturatieverzoeken automatisch aanmaken" defaultChecked={v.autoInvoice} /></div>
      <TextAreaField name="includedWork" label="Inbegrepen werkzaamheden" rows={3} defaultValue={v.includedWork} error={err("includedWork")} containerClassName="sm:col-span-2" />
      <TextAreaField name="notes" label="Interne notities" rows={2} defaultValue={v.notes} error={err("notes")} containerClassName="sm:col-span-2" />
    </div>
  );
}
