"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useFormAction } from "@/components/ui/use-form-action";
import type { OnboardingFormOptions } from "@/server/onboarding";
import { createOnboardingAction } from "../actions";
import { OnboardingFields, type OnboardingHeader } from "../onboarding-fields";

export function NewOnboardingForm({ options, initial, selected }: { options: OnboardingFormOptions; initial: OnboardingHeader; selected: string[] }) {
  const { onSubmit, pending, fieldError } = useFormAction(createOnboardingAction);
  return (
    <Card className="max-w-3xl p-5">
      <form onSubmit={onSubmit} noValidate aria-label="Nieuwe onboarding" className="space-y-5">
        <OnboardingFields v={initial} options={options} err={fieldError} withClient />
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium">Templates</legend>
          <p className="mb-2 text-[12.5px] text-muted">De onderdelen worden samengevoegd; dubbele onderdelen komen één keer in de lijst. Je kunt daarna nog onderdelen toevoegen of verwijderen.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.templates.map((t) => (
              <label key={t.id} className="flex items-start gap-2 rounded-md border border-border p-2.5 text-[13px]">
                <input type="checkbox" name="templateIds" value={t.id} defaultChecked={selected.includes(t.id)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                <span><span className="font-medium">{t.name}</span> <span className="text-muted">({t.count})</span>{t.description && <span className="block text-[12px] text-muted">{t.description}</span>}</span>
              </label>
            ))}
            {!options.templates.length && <p className="text-[13px] text-muted">Er zijn nog geen actieve templates.</p>}
          </div>
        </fieldset>
        <div className="flex justify-end"><Button type="submit" loading={pending}>Onboarding aanmaken</Button></div>
      </form>
    </Card>
  );
}
