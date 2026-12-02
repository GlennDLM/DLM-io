"use client";

import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/controls";
import { WEEKDAYS, minutesToHours } from "@/lib/organization";
import { cn } from "@/lib/cn";
import type { EmployeeFormOptions } from "@/server/team";

export type EmployeeValues = {
  id?: string; firstName: string; lastName: string; email: string | null; phone: string | null; jobTitle: string | null;
  departmentId: string | null; managerId: string | null; supervisorId: string | null; weeklyMinutes: number | null; workDays: number[];
  disciplineIds: string[]; roleIds: string[]; accessStartsAt: string | null; accessEndsAt: string | null; status?: string;
};

const DOMAIN_RING: Record<string, string> = { social: "peer-checked:border-domain-social peer-checked:bg-domain-social-soft peer-checked:text-domain-social", web: "peer-checked:border-domain-web peer-checked:bg-domain-web-soft peer-checked:text-domain-web", content: "peer-checked:border-domain-content peer-checked:bg-domain-content-soft peer-checked:text-domain-content" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-border pt-4 first:border-0 first:pt-0">
      <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Formulier voor nieuwe en bestaande medewerkers (profiel, organisatie, werk, rollen). */
export function EmployeeForm({ values, options, err, pending, onCancel, isNew }: {
  values?: EmployeeValues; options: EmployeeFormOptions; err: (k: string) => string | undefined; pending: boolean; onCancel: () => void; isNew: boolean;
}) {
  const v = values;
  const base = options.roles.filter((r) => !r.isAdditional);
  const extra = options.roles.filter((r) => r.isAdditional);
  const currentBase = v?.roleIds.find((id) => base.some((b) => b.id === id)) ?? base.find((b) => b.key === "medewerker")?.id ?? "";
  const people = options.people.filter((p) => p.id !== v?.id);
  const roleLocked = !options.canAssign;
  return (
    <div className="space-y-5">
      {v?.id && <input type="hidden" name="id" value={v.id} />}
      <Section title="Persoon">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="firstName" label="Voornaam" required defaultValue={v?.firstName} error={err("firstName")} />
          <TextField name="lastName" label="Achternaam" defaultValue={v?.lastName} error={err("lastName")} />
          <TextField name="email" type="email" label="Zakelijk e-mailadres" defaultValue={v?.email ?? ""} error={err("email")} hint={isNew ? "Nodig om uit te nodigen; mag leeg bij een voorbereid profiel" : undefined} />
          <TextField name="phone" type="tel" label="Telefoonnummer" defaultValue={v?.phone ?? ""} error={err("phone")} />
        </div>
      </Section>
      <Section title="Organisatie">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="jobTitle" label="Functie" defaultValue={v?.jobTitle ?? ""} error={err("jobTitle")} placeholder="Bijv. Content creator" />
          <SelectField name="departmentId" label="Afdeling" defaultValue={v?.departmentId ?? ""} error={err("departmentId")}
            options={[{ value: "", label: "Geen afdeling" }, ...options.departments.map((d) => ({ value: d.id, label: d.name }))]} />
          <SelectField name="managerId" label="Leidinggevende" defaultValue={v?.managerId ?? ""} error={err("managerId")}
            options={[{ value: "", label: "Geen" }, ...people.map((p) => ({ value: p.id, label: p.name }))]} />
          <SelectField name="supervisorId" label="Begeleider" defaultValue={v?.supervisorId ?? ""} error={err("supervisorId")} hint="Voor stagiairs: controleert werk voordat het naar de klant gaat"
            options={[{ value: "", label: "Geen" }, ...people.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium">Vakgebieden</p>
          <div className="flex flex-wrap gap-2">
            {options.disciplines.map((d) => (
              <label key={d.id} className="cursor-pointer">
                <input type="checkbox" name="disciplineIds" value={d.id} defaultChecked={v?.disciplineIds.includes(d.id)} className="peer sr-only" />
                <span className={cn("inline-flex h-8 items-center rounded-full border border-border px-3 text-[12.5px] text-muted transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  d.domain ? DOMAIN_RING[d.domain] : "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent")}>{d.name}</span>
              </label>
            ))}
          </div>
        </div>
      </Section>
      <Section title="Werk">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="weeklyHours" label="Contracturen per week" inputMode="decimal" defaultValue={minutesToHours(v?.weeklyMinutes)} error={err("weeklyHours")} placeholder="Bijv. 36" />
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Werkdagen</p>
            <div className="flex gap-1.5" role="group" aria-label="Werkdagen">
              {WEEKDAYS.map((d) => (
                <label key={d.n} className="cursor-pointer" title={d.long}>
                  <input type="checkbox" name="workDays" value={d.n} defaultChecked={(v?.workDays ?? (isNew ? [1, 2, 3, 4, 5] : [])).includes(d.n)} className="peer sr-only" aria-label={d.long} />
                  <span className="flex size-9 items-center justify-center rounded-md border border-border text-[12.5px] text-muted peer-checked:border-accent peer-checked:bg-accent peer-checked:font-medium peer-checked:text-accent-fg peer-focus-visible:ring-2 peer-focus-visible:ring-ring">{d.short}</span>
                </label>
              ))}
            </div>
          </div>
          <TextField name="accessStartsAt" type="date" label="Startdatum" defaultValue={v?.accessStartsAt?.slice(0, 10) ?? ""} error={err("accessStartsAt")} />
          <TextField name="accessEndsAt" type="date" label="Einddatum" defaultValue={v?.accessEndsAt?.slice(0, 10) ?? ""} error={err("accessEndsAt")} hint="Na deze dag wordt de toegang automatisch geblokkeerd (bijv. einde stage)" />
        </div>
      </Section>
      <Section title="Rol en rechten">
        {roleLocked && <p className="text-xs text-muted">Je kunt rollen bekijken maar niet wijzigen.</p>}
        <SelectField name="baseRole" label="Basisrol" required defaultValue={currentBase} error={err("baseRole")} disabled={roleLocked}
          options={base.filter((r) => r.assignable || r.id === currentBase).map((r) => ({ value: r.id, label: r.name }))}
          hint="Functie en rol zijn los van elkaar: de rol bepaalt de rechten." />
        {roleLocked && <input type="hidden" name="baseRole" value={currentBase} />}
        <div className="grid gap-2 sm:grid-cols-2">
          {extra.map((r) => {
            const has = !!v?.roleIds.includes(r.id);
            return (
              <div key={r.id}>
                <Checkbox name="extraRoles" value={r.id} label={r.name} defaultChecked={has} disabled={roleLocked || (!r.assignable && !has)} />
                {roleLocked && has && <input type="hidden" name="extraRoles" value={r.id} />}
              </div>
            );
          })}
        </div>
      </Section>
      {isNew && (
        <div className="rounded-md border border-border bg-surface-2/50 p-3">
          <Checkbox name="invite" label="Direct uitnodigen (e-mailadres verplicht)" defaultChecked={false} />
          <p className="mt-1 pl-6 text-xs text-muted">Zonder uitnodiging wordt het een voorbereid profiel; het account wordt pas actief na een uitnodiging.</p>
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" onClick={onCancel}>Annuleren</Button>
        <Button type="submit" loading={pending}>{isNew ? "Toevoegen" : "Opslaan"}</Button>
      </div>
    </div>
  );
}
