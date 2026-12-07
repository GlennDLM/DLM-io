"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Play, Plus, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TIME_KIND, WORK_TYPES, formatHM } from "@/lib/hours";
import type { RunningTimerInfo, TimeFormOptions } from "@/server/hours";
import { saveTime, startTimerAction, stopTimerAction } from "./actions";

export type TimeValues = {
  id: string; date: string; minutes: number; description: string; clientId: string | null; projectId: string | null; taskId: string | null;
  workType: string | null; billable: boolean; kind: string;
};
export type TimeDefaults = { clientId?: string; projectId?: string; taskId?: string; date?: string; description?: string };

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());

/** Uren boeken of bewerken. Een gekozen taak bepaalt project en klant (op de server gecontroleerd). */
export function TimeFormModal({ open, onClose, values, options, defaults, onSaved }: {
  open: boolean; onClose: () => void; values?: TimeValues; options: TimeFormOptions; defaults?: TimeDefaults; onSaved?: () => void;
}) {
  const v = values;
  const [taskId, setTaskId] = useState(v?.taskId ?? defaults?.taskId ?? "");
  const [projectId, setProjectId] = useState(v?.projectId ?? defaults?.projectId ?? "");
  const [clientId, setClientId] = useState(v?.clientId ?? defaults?.clientId ?? "");
  const save = useFormAction(saveTime, { onSuccess: () => { onClose(); onSaved?.(); } });
  const err = save.fieldError;
  const task = options.tasks.find((t) => t.value === taskId);
  const project = options.projects.find((p) => p.value === projectId);
  const lockedProject = !!task?.projectId;
  const lockedClient = !!(task?.clientId || project?.clientId);
  // Opties aanvullen met de standaardwaarde als die er niet tussen staat (bijv. vanaf een taakpagina).
  const withCurrent = (list: { value: string; label: string }[], val: string, label: string) => (val && !list.some((x) => x.value === val) ? [{ value: val, label }, ...list] : list);
  return (
    <Modal open={open} onClose={onClose} title={v ? "Uren bewerken" : "Uren boeken"} size="lg">
      <form onSubmit={save.onSubmit} noValidate className="space-y-4">
        {v && <input type="hidden" name="id" value={v.id} />}
        <div className="grid gap-4 sm:grid-cols-[10rem_8rem_1fr]">
          <TextField name="date" type="date" label="Datum" required defaultValue={v?.date ?? defaults?.date ?? today()} error={err("date")} />
          <TextField name="duration" label="Tijd" required defaultValue={v ? formatHM(v.minutes) : ""} error={err("duration")} placeholder="1:30 of 1,5" inputMode="decimal" autoFocus={!v} />
          <TextField name="description" label="Omschrijving" required defaultValue={v?.description ?? defaults?.description ?? ""} error={err("description")} maxLength={500} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField name="taskId" label="Taak" value={taskId} onChange={(e) => setTaskId(e.target.value)} error={err("taskId")}
            options={[{ value: "", label: "Geen taak" }, ...withCurrent(options.tasks, taskId, "Gekozen taak")]} />
          <SelectField name="projectId" label="Project" value={lockedProject ? task!.projectId! : projectId} onChange={(e) => setProjectId(e.target.value)} disabled={lockedProject} error={err("projectId")}
            hint={lockedProject ? "Volgt uit de taak" : undefined} options={[{ value: "", label: "Geen project" }, ...withCurrent(options.projects, lockedProject ? task!.projectId! : projectId, "Project van de taak")]} />
          {lockedProject && <input type="hidden" name="projectId" value={task!.projectId!} />}
          <SelectField name="clientId" label="Klant" value={lockedClient ? (task?.clientId ?? project?.clientId)! : clientId} onChange={(e) => setClientId(e.target.value)} disabled={lockedClient} error={err("clientId")}
            hint={lockedClient ? "Volgt uit taak of project" : undefined} options={[{ value: "", label: "Geen klant (intern)" }, ...withCurrent(options.clients, lockedClient ? (task?.clientId ?? project?.clientId)! : clientId, "Klant van taak/project")]} />
          {lockedClient && <input type="hidden" name="clientId" value={(task?.clientId ?? project?.clientId)!} />}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField name="workType" label="Type werk" defaultValue={v?.workType ?? ""} options={[{ value: "", label: "Kies…" }, ...WORK_TYPES.map((w) => ({ value: w, label: w }))]} />
          <SelectField name="kind" label="Soort" defaultValue={v?.kind ?? "CONTRACT"} options={Object.entries(TIME_KIND).map(([k, l]) => ({ value: k, label: l }))}
            hint="Los werk voor een klant? Gebruik ‘Losse uren registreren’, dan komt het bij Arshed." />
          <div className="pt-6"><Checkbox name="billable" label="Declarabel" defaultChecked={v ? v.billable : true} /></div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>Annuleren</Button>
          <Button type="submit" loading={save.pending}>{v ? "Opslaan" : "Boeken"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function LogTimeButton({ options, defaults, label = "Uren boeken", variant = "secondary" }: { options: TimeFormOptions; defaults?: TimeDefaults; label?: string; variant?: "primary" | "secondary" | "ghost" }) {
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(0);
  const router = useRouter();
  return (
    <>
      <Button size="sm" variant={variant} onClick={() => { setK((x) => x + 1); setOpen(true); }}><Plus className="size-4" />{label}</Button>
      <TimeFormModal key={k} open={open} onClose={() => setOpen(false)} options={options} defaults={defaults} onSaved={() => router.refresh()} />
    </>
  );
}

/** Timer starten voor een taak/project/klant (stopt een lopende timer en slaat die op). */
export function StartTimerButton({ taskId, projectId, clientId, description, label = "Timer starten" }: { taskId?: string; projectId?: string; clientId?: string; description?: string; label?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <Button size="sm" variant="secondary" loading={pending}
      onClick={() => start(async () => { const r = await startTimerAction({ taskId, projectId, clientId, description }); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}>
      <Play className="size-4" />{label}
    </Button>
  );
}

function elapsed(iso: string, now: number) {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Timer in de bovenbalk: loopt live mee; stoppen = opslaan als registratie (of weggooien). */
export function TopbarTimer({ timer, canLog }: { timer: RunningTimerInfo; canLog: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [desc, setDesc] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  useEffect(() => { if (!timer) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [timer]);
  if (!canLog) return null;
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => { const r = await fn(); toast(r.message, r.ok ? "success" : "error"); if (r.ok) { setOpen(false); setDesc(""); router.refresh(); } });

  if (!timer) {
    return (
      <>
        <button onClick={() => setOpen(true)} aria-label="Timer starten" title="Timer starten"
          className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text"><Clock className="size-4" /></button>
        <Modal open={open} onClose={() => setOpen(false)} title="Timer starten" size="sm"
          footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Annuleren</Button><Button loading={pending} onClick={() => run(() => startTimerAction({ description: desc }))}><Play className="size-4" />Starten</Button></>}>
          <TextField label="Waar werk je aan? (optioneel)" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} placeholder="Bijv. overleg Palletmatch" />
          <p className="mt-2 text-xs text-muted">Tip: vanaf een taak of project start je de timer meteen op de juiste plek.</p>
        </Modal>
      </>
    );
  }
  return (
    <>
      <button onClick={() => { setDesc(timer.description ?? ""); setOpen(true); }} aria-label={`Timer loopt: ${elapsed(timer.startedAt, now)}`}
        className="flex h-9 items-center gap-2 rounded-md border border-accent/40 bg-accent-soft px-2.5 text-[13px] font-medium text-accent">
        <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-accent" /></span>
        <span className="tabular">{elapsed(timer.startedAt, now)}</span>
        {timer.label && <span className="hidden max-w-40 truncate font-normal md:inline">{timer.label}</span>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Timer stoppen" size="sm"
        footer={<>
          <Button variant="ghost" loading={pending} onClick={() => run(() => stopTimerAction(false))}><Trash2 className="size-4" />Weggooien</Button>
          <Button loading={pending} onClick={() => run(() => stopTimerAction(true, desc))}><Square className="size-4" />Stoppen en opslaan</Button>
        </>}>
        <p className="mb-3 text-sm">Loopt sinds {new Date(timer.startedAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" })} · <span className="tabular font-medium">{elapsed(timer.startedAt, now)}</span>
          {timer.href && timer.label && <> · <Link href={timer.href} className="text-accent hover:underline" onClick={() => setOpen(false)}>{timer.label}</Link></>}</p>
        <TextField label="Omschrijving" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={500} placeholder={timer.label ?? "Werkzaamheden"} />
        <p className="mt-2 text-xs text-muted">Wordt opgeslagen als urenregistratie op de startdag, naar boven afgerond op hele minuten.</p>
      </Modal>
    </>
  );
}

export function MinutesBar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return <div className={cn("h-1.5 overflow-hidden rounded-full bg-surface-2", className)}><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>;
}
