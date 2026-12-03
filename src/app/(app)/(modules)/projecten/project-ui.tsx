"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/cn";
import { minutesToHours } from "@/lib/organization";
import { PROJECT_STATUS, PROJECT_STATUS_KEYS } from "@/lib/projects";
import { TASK_PRIORITY, TASK_PRIORITY_KEYS } from "@/lib/tasks";
import type { ProjectFormOptions } from "@/server/projects";
import { saveProject } from "./actions";

export function ProgressBar({ value, tone = "accent", label }: { value: number; tone?: "accent" | "success" | "warning" | "danger"; label: string }) {
  const color = { accent: "bg-accent", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full transition-all", color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export type ProjectValues = {
  id: string; name: string; clientId: string | null; projectType: string | null; leadId: string | null; status: string; priority: string;
  briefing: string | null; startDate: string | null; deadline: string | null; budgetCents: number | null; hoursBudgetMinutes: number | null; internalNotes: string | null;
};

const euro = (c: number | null) => (c == null ? "" : (c / 100).toLocaleString("nl-NL", { minimumFractionDigits: 0, maximumFractionDigits: 2 }));

export function ProjectFormModal({ open, onClose, values, options, defaults, showBudget, onSaved }: {
  open: boolean; onClose: () => void; values?: ProjectValues; options: ProjectFormOptions; defaults?: { clientId?: string };
  showBudget: boolean; onSaved?: (id: string) => void;
}) {
  const v = values;
  const isNew = !v;
  const [templateId, setTemplateId] = useState("");
  const template = options.templates.find((t) => t.value === templateId);
  const save = useFormAction(saveProject, { onSuccess: (s) => { onClose(); if (s.data?.id) onSaved?.(s.data.id); } });
  const err = save.fieldError;
  const leadOptions = options.canAssign ? [{ value: "", label: "Nog niet gekozen" }, ...options.people] : options.people.filter((p) => p.value === (v?.leadId ?? options.meId));
  return (
    <Modal open={open} onClose={onClose} size="lg" title={isNew ? "Nieuw project" : "Project bewerken"}
      description={isNew ? "Met een template staan de fases en standaardtaken meteen klaar." : undefined}>
      <form onSubmit={save.onSubmit} noValidate className="space-y-4">
        {v && <input type="hidden" name="id" value={v.id} />}
        {isNew && (
          <div>
            <SelectField name="templateId" label="Template" value={templateId} onChange={(e) => setTemplateId(e.target.value)} error={err("templateId")}
              options={[{ value: "", label: "Leeg project (zonder fases)" }, ...options.templates.map((t) => ({ value: t.value, label: t.label }))]} />
            {template && <p className="mt-1.5 text-xs text-muted">Fases: {template.phases.join(" → ")}</p>}
          </div>
        )}
        <TextField name="name" label="Projectnaam" required defaultValue={v?.name} error={err("name")} maxLength={160} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField name="clientId" label="Klant" defaultValue={v?.clientId ?? defaults?.clientId ?? ""} error={err("clientId")} options={[{ value: "", label: "Geen klant (intern)" }, ...options.clients]} />
          <TextField key={template?.value ?? "none"} name="projectType" label="Projecttype" defaultValue={v?.projectType ?? template?.projectType ?? ""} error={err("projectType")} placeholder="Bijv. Website" />
          <SelectField name="leadId" label="Projectleider" defaultValue={v ? v.leadId ?? "" : options.meId} error={err("leadId")} options={leadOptions}
            hint={!options.canAssign ? "Alleen wie mag toewijzen kan een ander kiezen" : undefined} />
          <SelectField name="status" label="Status" defaultValue={v?.status ?? "PLANNED"} options={PROJECT_STATUS_KEYS.map((k) => ({ value: k, label: PROJECT_STATUS[k].label }))} />
          <TextField name="startDate" type="date" label="Startdatum" defaultValue={v?.startDate ?? ""} error={err("startDate")} />
          <TextField name="deadline" type="date" label="Deadline" defaultValue={v?.deadline ?? ""} error={err("deadline")} />
          <SelectField name="priority" label="Prioriteit" defaultValue={v?.priority ?? "NORMAL"} options={TASK_PRIORITY_KEYS.map((k) => ({ value: k, label: TASK_PRIORITY[k].label }))} />
          <TextField name="hoursBudget" label="Urenbudget" inputMode="decimal" defaultValue={minutesToHours(v?.hoursBudgetMinutes)} error={err("hoursBudget")} placeholder="Bijv. 40" />
          {showBudget && (
            <TextField name="budget" label="Projectbudget (€, excl. btw)" inputMode="decimal" defaultValue={euro(v?.budgetCents ?? null)} error={err("budget")} placeholder="Bijv. 4.500"
              disabled={!options.canBudget} hint={!options.canBudget ? "Alleen inzage" : undefined} />
          )}
        </div>
        <TextAreaField name="briefing" label="Briefing" rows={5} defaultValue={v?.briefing ?? ""} error={err("briefing")} placeholder="Doel, doelgroep, wensen, randvoorwaarden…" />
        <TextAreaField name="internalNotes" label="Interne opmerkingen" rows={2} defaultValue={v?.internalNotes ?? ""} error={err("internalNotes")} />
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>Annuleren</Button>
          <Button type="submit" loading={save.pending}>{isNew ? "Project aanmaken" : "Opslaan"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function NewProjectButton({ options, defaults, openInitially = false, showBudget }: { options: ProjectFormOptions; defaults?: { clientId?: string }; openInitially?: boolean; showBudget: boolean }) {
  const [open, setOpen] = useState(openInitially);
  const [k, setK] = useState(0);
  const router = useRouter();
  return (
    <>
      <Button size="sm" onClick={() => { setK((x) => x + 1); setOpen(true); }}><Plus className="size-4" />Nieuw project</Button>
      <ProjectFormModal key={k} open={open} onClose={() => setOpen(false)} options={options} defaults={defaults} showBudget={showBudget} onSaved={(id) => router.push(`/projecten/${id}`)} />
    </>
  );
}
