"use client";

import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";
import { updateQuoteSettings } from "./actions";

type Settings = { iban: string | null; quoteValidityDays: number; paymentTermDays: number; quoteFollowUpDays: number; quoteIntro: string | null; quoteTerms: string | null; contractReminderDays: number; onboardingIntro: string | null };

export function QuoteSettingsForm({ settings, readOnly = false }: { settings: Settings; readOnly?: boolean }) {
  const { onSubmit, pending, fieldError: err } = useFormAction(updateQuoteSettings);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate aria-label="Offertestandaarden">
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
        <TextField name="iban" label="IBAN" defaultValue={settings.iban ?? ""} error={err("iban")} placeholder="NL00 BANK 0123 4567 89" hint="Staat in de voettekst van offertes" containerClassName="sm:col-span-2" />
        <TextField name="quoteValidityDays" type="number" min={1} max={365} label="Geldigheid (dagen)" defaultValue={settings.quoteValidityDays} error={err("quoteValidityDays")} />
        <TextField name="paymentTermDays" type="number" min={0} max={120} label="Betaaltermijn (dagen)" defaultValue={settings.paymentTermDays} error={err("paymentTermDays")} />
        <TextField name="quoteFollowUpDays" type="number" min={1} max={90} label="Opvolgen na (dagen)" defaultValue={settings.quoteFollowUpDays} error={err("quoteFollowUpDays")} hint="Herinnering voor de verantwoordelijke na versturen" />
        <TextAreaField name="quoteIntro" label="Standaard inleiding" rows={3} defaultValue={settings.quoteIntro ?? ""} error={err("quoteIntro")} containerClassName="sm:col-span-2" />
        <TextAreaField name="quoteTerms" label="Standaard voorwaarden" rows={6} defaultValue={settings.quoteTerms ?? ""} error={err("quoteTerms")} hint="Worden bij een nieuwe offerte ingevuld en zijn per offerte aan te passen" containerClassName="sm:col-span-2" />
        <h3 className="pt-2 text-[13px] font-semibold sm:col-span-2">Contracten en onboarding</h3>
        <TextField name="contractReminderDays" type="number" min={7} max={365} label="Signaleren vooraf (dagen)" defaultValue={settings.contractReminderDays} error={err("contractReminderDays")} hint="Zoveel dagen vóór de opzeg- of einddatum verschijnt een signaal en een verlengingstaak" />
        <TextAreaField name="onboardingIntro" label="Welkomsttekst intakeformulier" rows={4} defaultValue={settings.onboardingIntro ?? ""} error={err("onboardingIntro")} hint="Staat bovenaan de intakepagina voor de klant; per onboarding aan te passen" containerClassName="sm:col-span-2" />
      </fieldset>
      {!readOnly && <div className="flex justify-end border-t border-border pt-4"><Button type="submit" loading={pending}>Opslaan</Button></div>}
    </form>
  );
}
