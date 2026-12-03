"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarClock, CheckSquare, ListTree, MessageSquare, Plus, Repeat } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { minutesToHours } from "@/lib/organization";
import {
  TASK_KIND, TASK_KIND_KEYS, TASK_PRIORITY, TASK_PRIORITY_KEYS, TASK_RECURRENCE, TASK_RECURRENCE_KEYS, TASK_STATUS, TASK_STATUS_KEYS,
  describeDue, formatTaskNumber, isClosed, type TaskStatusKey,
} from "@/lib/tasks";
import type { TaskFormOptions, TaskRowData } from "@/server/tasks";
import { changeStatus, quickAddTask, saveTask } from "./actions";

const day = (s: string) => new Date(`${s}T00:00:00Z`);

export function DueLabel({ due, today, closed, className }: { due: string | null; today: string; closed?: boolean; className?: string }) {
  if (!due) return null;
  const d = day(due), t = day(today);
  const late = !closed && d < t;
  const soon = !closed && !late && d.getTime() - t.getTime() <= 86_400_000;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-xs", late ? "font-medium text-danger" : soon ? "font-medium text-warning" : "text-muted", className)}>
      <CalendarClock className="size-3.5" aria-hidden />{describeDue(d, t)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskRowData["priority"] }) {
  if (priority === "NORMAL" || priority === "LOW") return null;
  return <Badge tone={TASK_PRIORITY[priority].tone}>{TASK_PRIORITY[priority].label}</Badge>;
}

/** Statuskeuze; "Goedgekeurd" alleen voor wie mag goedkeuren. */
export function StatusSelect({ id, status, canApprove, size = "sm", onDone, className }: { id: string; status: TaskStatusKey; canApprove: boolean; size?: "sm" | "md"; onDone?: () => void; className?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <select aria-label="Status" value={status} disabled={pending}
      onChange={(e) => {
        const next = e.target.value as TaskStatusKey;
        start(async () => { const r = await changeStatus(id, next); toast(r.message, r.ok ? "success" : "error"); if (r.ok) { onDone?.(); router.refresh(); } });
      }}
      className={cn("rounded-md border border-border bg-surface text-text focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60",
        size === "sm" ? "h-7 pl-2 pr-6 text-[12.5px]" : "h-9 pl-3 pr-8 text-sm", className)}>
      {TASK_STATUS_KEYS.map((k) => <option key={k} value={k} disabled={k === "APPROVED" && !canApprove && status !== "APPROVED"}>{TASK_STATUS[k].label}{k === "APPROVED" && !canApprove ? " (niet toegestaan)" : ""}</option>)}
    </select>
  );
}

/** Snel afvinken: zet op Afgerond (of terug naar Te doen). */
export function DoneToggle({ task }: { task: Pick<TaskRowData, "id" | "status" | "title"> }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const done = task.status === "DONE";
  return (
    <button type="button" disabled={pending} role="checkbox" aria-checked={done} aria-label={done ? `${task.title} heropenen` : `${task.title} afronden`}
      onClick={() => start(async () => { const r = await changeStatus(task.id, done ? "TODO" : "DONE"); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}
      className={cn("mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-50",
        done ? "border-success bg-success text-white" : "border-border-strong hover:border-success")}>
      {done && <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden><path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </button>
  );
}

/** Eén taakregel (lijsten, Mijn werk, klantkaart). */
export function TaskRow({ t, today, showClient = true, showAssignee = true }: { t: TaskRowData; today: string; showClient?: boolean; showAssignee?: boolean }) {
  const closed = isClosed(t.status);
  return (
    <li className="flex items-start gap-3 px-4 py-2.5 hover:bg-surface-2/60">
      <DoneToggle task={t} />
      <div className="min-w-0 flex-1">
        <Link href={`/taken/${t.id}`} className={cn("block text-[13.5px] font-medium hover:text-accent", closed && "text-muted line-through")}>{t.title}</Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span className="tabular">{formatTaskNumber(t.number)}</span>
          {t.parent && <span className="truncate">↳ {t.parent.title}</span>}
          {t.project && <Link href={`/projecten/${t.project.id}`} className="truncate hover:text-accent">{t.project.name}{t.phase ? ` · ${t.phase.name}` : ""}</Link>}
          {showClient && t.client && !t.project && <span className="truncate">{t.client.name}</span>}
          <DueLabel due={t.dueDate} today={today} closed={closed} />
          {t.recurrence !== "NONE" && <span className="inline-flex items-center gap-1" title={TASK_RECURRENCE[t.recurrence]}><Repeat className="size-3.5" aria-label="terugkerend" /></span>}
          {t.subtasks.total > 0 && <span className="inline-flex items-center gap-1"><ListTree className="size-3.5" aria-hidden />{t.subtasks.done}/{t.subtasks.total}</span>}
          {t.checklist.total > 0 && <span className="inline-flex items-center gap-1"><CheckSquare className="size-3.5" aria-hidden />{t.checklist.done}/{t.checklist.total}</span>}
          {t.comments > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" aria-hidden />{t.comments}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {t.blocked > 0 && !closed && <Badge tone="warning">Wacht op {t.blocked}</Badge>}
        <PriorityBadge priority={t.priority} />
        {!["TODO", "NEW", "DONE"].includes(t.status) && <Badge tone={TASK_STATUS[t.status].tone} className="hidden sm:inline-flex">{TASK_STATUS[t.status].label}</Badge>}
        {showAssignee && (t.assignee ? <span title={t.assignee.name}><Avatar name={t.assignee.name} src={t.assignee.avatar} size="sm" /></span> : <span className="text-xs text-subtle">Niemand</span>)}
      </div>
    </li>
  );
}

/** Snel een taak toevoegen met alleen een titel (verantwoordelijke: jijzelf). */
export function QuickAdd({ clientId, parentId, projectId, phaseId, placeholder = "Snel een taak toevoegen…", label = "Snel een taak toevoegen" }: { clientId?: string; parentId?: string; projectId?: string; phaseId?: string; placeholder?: string; label?: string }) {
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <form className="flex gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!title.trim()) return;
      start(async () => { const r = await quickAddTask(title, { clientId, parentId, projectId, phaseId }); toast(r.message, r.ok ? "success" : "error"); if (r.ok) { setTitle(""); router.refresh(); } });
    }}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} aria-label={label} maxLength={200}
        className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring" />
      <Button type="submit" size="sm" variant="secondary" loading={pending} disabled={!title.trim()}><Plus className="size-4" />Toevoegen</Button>
    </form>
  );
}

export type TaskValues = {
  id: string; title: string; description: string | null; priority: string; kind: string; clientId: string | null; assigneeId: string | null;
  dueDate: string | null; estimateMinutes: number | null; recurrence: string; parentId: string | null; status: TaskStatusKey;
  projectId?: string | null; phaseId?: string | null;
};
type TaskDefaults = { clientId?: string; kind?: string; status?: TaskStatusKey; projectId?: string; phaseId?: string };

/** Volledig taakformulier (nieuw of bewerken). */
export function TaskFormModal({ open, onClose, values, options, defaults, onSaved }: {
  open: boolean; onClose: () => void; values?: TaskValues; options: TaskFormOptions;
  defaults?: TaskDefaults; onSaved?: (id: string) => void;
}) {
  const v = values;
  const [projectId, setProjectId] = useState(v?.projectId ?? defaults?.projectId ?? "");
  const project = options.projects.find((p) => p.value === projectId);
  const isNew = !v;
  const save = useFormAction(saveTask, { onSuccess: (s) => { onClose(); if (s.data?.id) onSaved?.(s.data.id); } });
  const err = save.fieldError;
  const assigneeOptions = options.canAssign ? [{ value: "", label: "Niemand (nog verdelen)" }, ...options.people] : options.people.filter((p) => p.value === options.meId || p.value === v?.assigneeId);
  return (
    <Modal open={open} onClose={onClose} size="lg" title={isNew ? "Nieuwe taak" : "Taak bewerken"}>
      <form onSubmit={save.onSubmit} noValidate className="space-y-4">
        {v && <input type="hidden" name="id" value={v.id} />}
        {isNew && defaults?.status && <input type="hidden" name="status" value={defaults.status} />}
        <TextField name="title" label="Titel" required defaultValue={v?.title} error={err("title")} autoFocus={isNew} maxLength={200} />
        <TextAreaField name="description" label="Omschrijving" rows={4} defaultValue={v?.description ?? ""} error={err("description")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField name="assigneeId" label="Verantwoordelijke" defaultValue={v ? v.assigneeId ?? "" : options.meId} error={err("assigneeId")}
            hint={!options.canAssign ? "Je kunt alleen jezelf toewijzen" : undefined} options={assigneeOptions} />
          <TextField name="dueDate" type="date" label="Deadline" defaultValue={v?.dueDate ?? ""} error={err("dueDate")} />
          <SelectField name="priority" label="Prioriteit" defaultValue={v?.priority ?? "NORMAL"} options={TASK_PRIORITY_KEYS.map((k) => ({ value: k, label: TASK_PRIORITY[k].label }))} />
          <SelectField name="kind" label="Soort werk" defaultValue={v?.kind ?? defaults?.kind ?? (defaults?.clientId ? "CLIENT" : "INTERNAL")} options={TASK_KIND_KEYS.map((k) => ({ value: k, label: TASK_KIND[k] }))} />
          <SelectField name="clientId" label="Klant" defaultValue={v?.clientId ?? defaults?.clientId ?? ""} error={err("clientId")}
            options={[{ value: "", label: "Geen klant" }, ...options.clients]} />
          {!v?.parentId && options.projects.length > 0 && (
            <SelectField name="projectId" label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} error={err("projectId")}
              options={[{ value: "", label: "Geen project" }, ...options.projects]} />
          )}
          {!v?.parentId && project && project.phases.length > 0 && (
            <SelectField key={projectId} name="phaseId" label="Fase" defaultValue={v?.projectId === projectId ? v?.phaseId ?? "" : defaults?.phaseId ?? ""} error={err("phaseId")}
              options={[{ value: "", label: "Geen fase" }, ...project.phases]} />
          )}
          <TextField name="estimate" label="Geschatte tijd (uren)" inputMode="decimal" defaultValue={minutesToHours(v?.estimateMinutes)} error={err("estimate")} placeholder="Bijv. 1,5" />
          {!v?.parentId && (
            <SelectField name="recurrence" label="Herhalen" defaultValue={v?.recurrence ?? "NONE"} hint="Bij afronden wordt de volgende automatisch aangemaakt"
              options={TASK_RECURRENCE_KEYS.map((k) => ({ value: k, label: TASK_RECURRENCE[k] }))} />
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>Annuleren</Button>
          <Button type="submit" loading={save.pending}>{isNew ? "Taak aanmaken" : "Opslaan"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Knop "Nieuwe taak" met formulier; na aanmaken naar de taak. */
export function NewTaskButton({ options, defaults, size = "sm", label = "Nieuwe taak", openInitially = false, stay = false }: {
  options: TaskFormOptions; defaults?: TaskDefaults; size?: "sm" | "md"; label?: string; openInitially?: boolean; stay?: boolean;
}) {
  const [open, setOpen] = useState(openInitially);
  const [k, setK] = useState(0);
  const router = useRouter();
  return (
    <>
      <Button size={size} onClick={() => { setK((x) => x + 1); setOpen(true); }}><Plus className="size-4" />{label}</Button>
      <TaskFormModal key={k} open={open} onClose={() => setOpen(false)} options={options} defaults={defaults}
        onSaved={(id) => (stay ? router.refresh() : router.push(`/taken/${id}`))} />
    </>
  );
}
