"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/controls";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { CLIENT_SOURCES, CLIENT_STATUS, CLIENT_STATUS_KEYS } from "@/lib/clients";
import { saveClient } from "./actions";

export type ClientValues = {
  id: string; name: string; legalName: string | null; industry: string | null; kvkNumber: string | null; vatNumber: string | null;
  website: string | null; phone: string | null; email: string | null; addressLine: string | null; postalCode: string | null; city: string | null;
  country: string; status: string; accountManagerId: string | null; memberIds: string[]; startDate: string | null; source: string | null;
  tags: string[]; internalNotes: string | null;
};
export type StaffOption = { value: string; label: string };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-border pt-4 first:border-0 first:pt-0">
      <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Formulier voor een nieuwe of bestaande klant, in een modal. */
export function ClientFormModal({ open, onClose, values, staff, canAssign, meId, onSaved }: {
  open: boolean; onClose: () => void; values?: ClientValues; staff: StaffOption[]; canAssign: boolean; meId: string;
  onSaved?: (id: string) => void;
}) {
  const v = values;
  const isNew = !v;
  const [dupHint, setDupHint] = useState(false);
  const save = useFormAction(saveClient, {
    onSuccess: (s) => { setDupHint(false); onClose(); if (s.data?.id) onSaved?.(s.data.id); },
  });
  const err = save.fieldError;
  const nameErr = err("name");
  const isDup = !!nameErr?.startsWith("Bestaat al") || !!err("kvkNumber")?.startsWith("Bestaat al");
  if (isDup && !dupHint) setDupHint(true);

  return (
    <Modal open={open} onClose={onClose} size="lg" title={isNew ? "Nieuwe klant" : `${v.name} bewerken`}
      description={isNew ? "Een klant bestaat maar één keer. We controleren op dubbele namen en KvK-nummers." : undefined}>
      <form onSubmit={save.onSubmit} noValidate className="space-y-5">
        {v && <input type="hidden" name="id" value={v.id} />}
        <Section title="Bedrijf">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="name" label="Bedrijfsnaam" required defaultValue={v?.name} error={nameErr} autoFocus={isNew} />
            <TextField name="legalName" label="Statutaire naam" defaultValue={v?.legalName ?? ""} error={err("legalName")} placeholder="Bijv. Bakkerij Noord B.V." />
            <TextField name="industry" label="Branche" defaultValue={v?.industry ?? ""} error={err("industry")} placeholder="Bijv. Horeca" />
            <SelectField name="status" label="Klantstatus" required defaultValue={v?.status ?? "ACTIVE"} error={err("status")}
              options={CLIENT_STATUS_KEYS.map((k) => ({ value: k, label: CLIENT_STATUS[k].label }))} />
            <TextField name="kvkNumber" label="KvK-nummer" inputMode="numeric" defaultValue={v?.kvkNumber ?? ""} error={err("kvkNumber")} />
            <TextField name="vatNumber" label="Btw-nummer" defaultValue={v?.vatNumber ?? ""} error={err("vatNumber")} placeholder="NL123456789B01" />
          </div>
        </Section>
        <Section title="Contact en adres">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="website" label="Website" defaultValue={v?.website ?? ""} error={err("website")} placeholder="voorbeeld.nl" />
            <TextField name="email" type="email" label="Algemeen e-mailadres" defaultValue={v?.email ?? ""} error={err("email")} />
            <TextField name="phone" type="tel" label="Algemeen telefoonnummer" defaultValue={v?.phone ?? ""} error={err("phone")} />
            <TextField name="addressLine" label="Adres" defaultValue={v?.addressLine ?? ""} error={err("addressLine")} placeholder="Straat en huisnummer" />
            <TextField name="postalCode" label="Postcode" defaultValue={v?.postalCode ?? ""} error={err("postalCode")} />
            <TextField name="city" label="Plaats" defaultValue={v?.city ?? ""} error={err("city")} />
            <TextField name="country" label="Land" defaultValue={v?.country ?? "Nederland"} error={err("country")} />
          </div>
        </Section>
        <Section title="Relatie">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField name="accountManagerId" label="Accountmanager" defaultValue={v ? v.accountManagerId ?? "" : canAssign ? meId : ""} error={err("accountManagerId")} disabled={!canAssign}
              hint={!canAssign ? "Alleen wie mag toewijzen kan dit wijzigen" : undefined}
              options={[{ value: "", label: "Nog niet gekozen" }, ...staff]} />
            {!canAssign && v && <input type="hidden" name="accountManagerId" value={v.accountManagerId ?? ""} />}
            <TextField name="startDate" type="date" label="Klant sinds" defaultValue={v?.startDate ?? ""} error={err("startDate")} />
            <div>
              <TextField name="source" label="Herkomst" list="client-sources" defaultValue={v?.source ?? ""} error={err("source")} placeholder="Bijv. Doorverwijzing" />
              <datalist id="client-sources">{CLIENT_SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
            </div>
            <TextField name="tags" label="Tags" defaultValue={v?.tags.join(", ") ?? ""} error={err("tags")} hint="Gescheiden door komma's" placeholder="Bijv. hosting, lokaal" />
          </div>
          {canAssign ? (
            <div>
              <p className="mb-1.5 text-[13px] font-medium">Betrokken medewerkers</p>
              <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-md border border-border p-2.5 sm:grid-cols-2">
                {staff.map((s) => <Checkbox key={s.value} name="memberIds" value={s.value} label={s.label} defaultChecked={v?.memberIds.includes(s.value)} />)}
              </div>
            </div>
          ) : v?.memberIds.map((m) => <input key={m} type="hidden" name="memberIds" value={m} />)}
        </Section>
        <Section title="Intern">
          <TextAreaField name="internalNotes" label="Interne opmerkingen" rows={3} defaultValue={v?.internalNotes ?? ""} error={err("internalNotes")} hint="Alleen zichtbaar voor collega's met toegang tot deze klant" />
        </Section>
        {isNew && dupHint && (
          <div className="rounded-md border border-warning/40 bg-warning-soft p-3 text-[13px]">
            <Checkbox name="allowDuplicate" label="Toch aanmaken (het is echt een andere klant)" />
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>Annuleren</Button>
          <Button type="submit" loading={save.pending}>{isNew ? "Klant aanmaken" : "Opslaan"}</Button>
        </div>
      </form>
    </Modal>
  );
}
