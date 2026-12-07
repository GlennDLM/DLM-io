"use client";

import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";
import { updateCompanySettings } from "./actions";

type Settings = {
  companyName: string; legalName: string | null; kvkNumber: string | null; vatNumber: string | null; email: string | null;
  phone: string | null; website: string | null; addressLine: string | null; postalCode: string | null; city: string | null;
  defaultVatRate: number; defaultWeeklyHours: number;
};

export function CompanyForm({ settings, readOnly = false }: { settings: Settings; readOnly?: boolean }) {
  const { onSubmit, pending, fieldError: err } = useFormAction(updateCompanySettings);
  const v = (x: string | null) => x ?? "";

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate aria-label="Bedrijfsgegevens">
      <fieldset disabled={readOnly} className="contents">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Bedrijf</legend>
        <TextField name="companyName" label="Bedrijfsnaam" required defaultValue={settings.companyName} error={err("companyName")} />
        <TextField name="legalName" label="Statutaire naam" defaultValue={v(settings.legalName)} error={err("legalName")} hint="Zoals ingeschreven bij de KvK" />
        <TextField name="kvkNumber" label="KvK-nummer" inputMode="numeric" defaultValue={v(settings.kvkNumber)} error={err("kvkNumber")} />
        <TextField name="vatNumber" label="Btw-nummer" defaultValue={v(settings.vatNumber)} error={err("vatNumber")} placeholder="NL123456789B01" />
        <TextField name="email" type="email" label="Algemeen e-mailadres" defaultValue={v(settings.email)} error={err("email")} />
        <TextField name="phone" type="tel" label="Telefoonnummer" defaultValue={v(settings.phone)} error={err("phone")} />
        <TextField name="website" type="url" label="Website" defaultValue={v(settings.website)} error={err("website")} placeholder="https://" containerClassName="sm:col-span-2" />
      </fieldset>
      <fieldset className="grid gap-4 border-t border-border pt-5 sm:grid-cols-6">
        <legend className="sr-only">Adres</legend>
        <TextField name="addressLine" label="Adres" defaultValue={v(settings.addressLine)} error={err("addressLine")} containerClassName="sm:col-span-6" />
        <TextField name="postalCode" label="Postcode" defaultValue={v(settings.postalCode)} error={err("postalCode")} placeholder="1234 AB" containerClassName="sm:col-span-2" />
        <TextField name="city" label="Plaats" defaultValue={v(settings.city)} error={err("city")} containerClassName="sm:col-span-4" />
      </fieldset>
      <fieldset className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
        <legend className="sr-only">Standaarden</legend>
        <SelectField name="defaultVatRate" label="Standaard btw-tarief" defaultValue={String(settings.defaultVatRate)} error={err("defaultVatRate")}
          options={[{ value: "21", label: "21% (hoog)" }, { value: "9", label: "9% (laag)" }, { value: "0", label: "0% / verlegd" }]}
          hint="Bedragen in het systeem zijn altijd exclusief btw" />
        <TextField name="defaultWeeklyHours" type="number" min={1} max={60} label="Standaard werkuren per week" defaultValue={settings.defaultWeeklyHours} error={err("defaultWeeklyHours")} hint="Per medewerker aan te passen (fase 3)" />
      </fieldset>
      </fieldset>
      {readOnly ? <p className="border-t border-border pt-4 text-xs text-muted">Je kunt deze gegevens bekijken maar niet wijzigen.</p> : (
        <div className="flex justify-end border-t border-border pt-4">
          <Button type="submit" loading={pending}>Opslaan</Button>
        </div>
      )}
    </form>
  );
}
