"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Check, ExternalLink, Flag, ListChecks, Package, Pencil, Plus, RotateCcw, Trash2, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/lib/action-result";
import { DELIVERABLE_STATUS, DELIVERABLE_STATUS_KEYS, type DeliverableStatusKey } from "@/lib/projects";
import { describeDue } from "@/lib/tasks";
import type { ProjectFormOptions } from "@/server/projects";
import type { TaskFormOptions, TaskRowData } from "@/server/tasks";
import { NewTaskButton, QuickAdd, TaskRow } from "../../taken/task-ui";
import { ProjectFormModal, type ProjectValues } from "../project-ui";
import {
  completePhase, deleteProject, deliverableStatus, removeDeliverable, removeMember, removeMilestone, removePhase, saveDeliverableAction, saveMember,
  saveMilestoneAction, savePhaseAction, shiftPhase, toggleMilestoneAction,
} from "../actions";

type Domain = "social" | "web" | "content" | null;
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const fmt = (s: string) => new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(day(s));

function useRun() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult>, after?: () => void) => start(async () => {
    const r = await fn();
    if (r.message) toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { after?.(); router.refresh(); }
  });
  return { pending, run };
}

// ───────────────────────── Kopacties ─────────────────────────

export function ProjectActions({ values, options, canEdit, canDelete, showBudget }: { values: ProjectValues; options: ProjectFormOptions; canEdit: boolean; canDelete: boolean; showBudget: boolean }) {
  const [editing, setEditing] = useState(false);
  const [k, setK] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  const { pending, run } = useRun();
  return (
    <div className="flex gap-2">
      {canDelete && <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} aria-label="Project verwijderen"><Trash2 className="size-4" /></Button>}
      {canEdit && <Button size="sm" onClick={() => { setK((x) => x + 1); setEditing(true); }}><Pencil className="size-4" />Bewerken</Button>}
      {canEdit && <ProjectFormModal key={k} open={editing} onClose={() => setEditing(false)} values={values} options={options} showBudget={showBudget} onSaved={() => router.refresh()} />}
      <ConfirmDialog open={confirm} title={`${values.name} verwijderen?`} confirmLabel="Naar prullenbak" loading={pending}
        description="Het project verdwijnt uit alle overzichten en is te herstellen via de prullenbak. Taken blijven bestaan."
        onCancel={() => setConfirm(false)} onConfirm={() => run(() => deleteProject(values.id), () => router.push("/projecten"))} />
    </div>
  );
}

// ───────────────────────── Fases ─────────────────────────

type Phase = { id: string; name: string; status: "TODO" | "ACTIVE" | "DONE"; dueDate: string | null; open: number; total: number };

export function PhasesPanel({ projectId, canEdit, phases }: { projectId: string; canEdit: boolean; phases: Phase[] }) {
  const [editing, setEditing] = useState<Phase | "new" | null>(null);
  const [k, setK] = useState(0);
  const [removing, setRemoving] = useState<Phase | null>(null);
  const { pending, run } = useRun();
  const save = useFormAction(savePhaseAction, { onSuccess: () => setEditing(null) });
  const ph = editing && editing !== "new" ? editing : null;
  return (
    <Card>
      <CardHeader title="Fases" description={phases.length ? `${phases.filter((p) => p.status === "DONE").length} van ${phases.length} afgerond` : "Deel het project op in fases."}
        actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Fase</Button> : undefined} />
      {phases.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen fases.</p> : (
        <ol className="px-5 pb-4" aria-label="Fases">
          {phases.map((p, i) => (
            <li key={p.id} className="group relative flex items-start gap-3 pb-3 last:pb-0">
              {i < phases.length - 1 && <span className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-border" aria-hidden />}
              <span className={cn("relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-semibold",
                p.status === "DONE" ? "border-success bg-success text-white" : p.status === "ACTIVE" ? "border-accent bg-accent-soft text-accent" : "border-border bg-surface text-subtle")}>
                {p.status === "DONE" ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-[13.5px]", p.status === "ACTIVE" && "font-semibold", p.status === "DONE" && "text-muted")}>
                  <span>{p.name}</span>{p.status === "ACTIVE" && <span className="ml-2 text-xs font-medium text-accent">Huidige fase</span>}
                </p>
                <p className="text-xs text-muted">{p.total ? `${p.total - p.open} van ${p.total} taken af` : "Geen taken"}{p.dueDate ? ` · gereed ${fmt(p.dueDate)}` : ""}</p>
              </div>
              {canEdit && (
                <span className="flex shrink-0 items-center gap-0.5">
                  {p.status !== "DONE"
                    ? <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => completePhase(projectId, p.id, true))} aria-label={`Fase ${p.name} afronden`}><Check className="size-3.5" />Afronden</Button>
                    : <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => completePhase(projectId, p.id, false))} aria-label={`Fase ${p.name} heropenen`}><RotateCcw className="size-3.5" /></Button>}
                  <span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Button variant="ghost" size="sm" disabled={pending || i === 0} onClick={() => run(() => shiftPhase(projectId, p.id, -1))} aria-label={`${p.name} omhoog`}><ArrowUp className="size-3.5" /></Button>
                    <Button variant="ghost" size="sm" disabled={pending || i === phases.length - 1} onClick={() => run(() => shiftPhase(projectId, p.id, 1))} aria-label={`${p.name} omlaag`}><ArrowDown className="size-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => { setK((x) => x + 1); setEditing(p); }} aria-label={`${p.name} bewerken`}><Pencil className="size-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setRemoving(p)} aria-label={`${p.name} verwijderen`}><Trash2 className="size-3.5" /></Button>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={ph ? "Fase bewerken" : "Fase toevoegen"}>
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {ph && <input type="hidden" name="id" value={ph.id} />}
          <TextField name="name" label="Naam" required defaultValue={ph?.name} error={save.fieldError("name")} autoFocus maxLength={80} />
          <TextField name="dueDate" type="date" label="Gereed op (optioneel)" defaultValue={ph?.dueDate ?? ""} />
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!removing} title={`Fase ${removing?.name ?? ""} verwijderen?`} confirmLabel="Verwijderen" loading={pending}
        description="Taken van deze fase blijven bij het project, maar zonder fase."
        onCancel={() => setRemoving(null)} onConfirm={() => run(() => removePhase(projectId, removing!.id), () => setRemoving(null))} />
    </Card>
  );
}

// ───────────────────────── Mijlpalen ─────────────────────────

type Milestone = { id: string; title: string; dueDate: string | null; done: boolean; phaseId: string | null };

export function MilestonesPanel({ projectId, canEdit, milestones, phases, today }: { projectId: string; canEdit: boolean; milestones: Milestone[]; phases: { value: string; label: string }[]; today: string }) {
  const [editing, setEditing] = useState<Milestone | "new" | null>(null);
  const [k, setK] = useState(0);
  const { pending, run } = useRun();
  const save = useFormAction(saveMilestoneAction, { onSuccess: () => setEditing(null) });
  const m = editing && editing !== "new" ? editing : null;
  return (
    <Card>
      <CardHeader title="Mijlpalen" actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Mijlpaal</Button> : undefined} />
      {milestones.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen mijlpalen. Bijvoorbeeld: ontwerp akkoord, website live.</p> : (
        <ul className="divide-y divide-border px-5 pb-2" aria-label="Mijlpalen">
          {milestones.map((x) => {
            const late = !x.done && x.dueDate && day(x.dueDate) < day(today);
            return (
              <li key={x.id} className="group flex items-center gap-3 py-2.5">
                <button type="button" role="checkbox" aria-checked={x.done} aria-label={x.done ? `${x.title} heropenen` : `${x.title} behaald`} disabled={!canEdit || pending}
                  onClick={() => run(() => toggleMilestoneAction(projectId, x.id))}
                  className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border-2", x.done ? "border-success bg-success text-white" : "border-border-strong text-subtle hover:border-success")}>
                  {x.done ? <Check className="size-3.5" /> : <Flag className="size-3" />}
                </button>
                <span className={cn("min-w-0 flex-1 text-[13.5px]", x.done && "text-muted line-through")}>{x.title}{x.phaseId && <span className="ml-2 text-xs text-muted">{phases.find((p) => p.value === x.phaseId)?.label}</span>}</span>
                {x.dueDate && <span className={cn("whitespace-nowrap text-xs", late ? "font-medium text-danger" : "text-muted")}>{describeDue(day(x.dueDate), day(today))}</span>}
                {canEdit && (
                  <span className="flex opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                    <Button variant="ghost" size="sm" onClick={() => { setK((y) => y + 1); setEditing(x); }} aria-label={`${x.title} bewerken`}><Pencil className="size-3.5" /></Button>
                    <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => removeMilestone(projectId, x.id))} aria-label={`${x.title} verwijderen`}><Trash2 className="size-3.5" /></Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={m ? "Mijlpaal bewerken" : "Mijlpaal toevoegen"}>
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {m && <input type="hidden" name="id" value={m.id} />}
          <TextField name="title" label="Mijlpaal" required defaultValue={m?.title} error={save.fieldError("title")} autoFocus placeholder="Bijv. Ontwerp akkoord" maxLength={160} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="dueDate" type="date" label="Datum" defaultValue={m?.dueDate ?? ""} />
            <SelectField name="phaseId" label="Fase" defaultValue={m?.phaseId ?? ""} options={[{ value: "", label: "Geen" }, ...phases]} />
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
    </Card>
  );
}

// ───────────────────────── Opleveringen ─────────────────────────

type Deliverable = { id: string; title: string; description: string | null; url: string | null; status: DeliverableStatusKey; dueDate: string | null; revisionCount: number; feedback: string | null; phaseId: string | null; approvedAt: string | null };

export function DeliverablesPanel({ projectId, canEdit, deliverables, phases }: { projectId: string; canEdit: boolean; deliverables: Deliverable[]; phases: { value: string; label: string }[] }) {
  const [editing, setEditing] = useState<Deliverable | "new" | null>(null);
  const [statusFor, setStatusFor] = useState<{ d: Deliverable; status: DeliverableStatusKey } | null>(null);
  const [k, setK] = useState(0);
  const { pending, run } = useRun();
  const save = useFormAction(saveDeliverableAction, { onSuccess: () => setEditing(null) });
  const setStatus = useFormAction(deliverableStatus, { onSuccess: () => setStatusFor(null) });
  const d = editing && editing !== "new" ? editing : null;
  const next: Partial<Record<DeliverableStatusKey, DeliverableStatusKey[]>> = { TODO: ["READY"], READY: ["DELIVERED", "TODO"], DELIVERED: ["APPROVED", "REVISION"], REVISION: ["READY", "DELIVERED"], APPROVED: ["REVISION"] };
  return (
    <>
      {canEdit && deliverables.length > 0 && <div className="mb-3 flex justify-end"><Button size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Oplevering</Button></div>}
      {deliverables.length === 0 ? (
        <Card><EmptyState icon={Package} title="Nog geen opleveringen" description="Leg vast wat de klant krijgt (bijv. ontwerp homepage, logo-bestanden) en volg revisies en akkoord."
          action={canEdit ? <Button size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Oplevering</Button> : undefined} /></Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Opleveringen">
          {deliverables.map((x) => (
            <li key={x.id}>
              <Card className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{x.title}</p>
                    <p className="text-xs text-muted">{[x.phaseId && phases.find((p) => p.value === x.phaseId)?.label, x.dueDate && `gepland ${fmt(x.dueDate)}`, x.revisionCount ? `${x.revisionCount} ${x.revisionCount === 1 ? "revisie" : "revisies"}` : null].filter(Boolean).join(" · ") || " "}</p>
                  </div>
                  <Badge tone={DELIVERABLE_STATUS[x.status].tone}>{DELIVERABLE_STATUS[x.status].label}</Badge>
                </div>
                {x.description && <p className="mt-2 whitespace-pre-line text-[13px]">{x.description}</p>}
                {x.feedback && <p className="mt-2 rounded-md bg-warning-soft/60 px-3 py-2 text-[13px]"><span className="font-medium">Feedback: </span>{x.feedback}</p>}
                {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] text-accent hover:underline"><ExternalLink className="size-3.5" />Bekijken</a>}
                {canEdit && (
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                    {(next[x.status] ?? []).map((s) => (
                      <Button key={s} size="sm" variant={s === "APPROVED" ? "primary" : "secondary"} disabled={pending}
                        onClick={() => setStatusFor({ d: x, status: s })}>{s === "REVISION" ? "Revisie gevraagd" : s === "APPROVED" ? "Akkoord klant" : s === "DELIVERED" ? "Opgeleverd" : s === "READY" ? "Klaar voor oplevering" : "Terug naar te doen"}</Button>
                    ))}
                    <span className="ml-auto flex">
                      <Button variant="ghost" size="sm" onClick={() => { setK((y) => y + 1); setEditing(x); }} aria-label={`${x.title} bewerken`}><Pencil className="size-3.5" /></Button>
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => removeDeliverable(projectId, x.id))} aria-label={`${x.title} verwijderen`}><Trash2 className="size-3.5" /></Button>
                    </span>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={d ? "Oplevering bewerken" : "Oplevering toevoegen"}>
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {d && <input type="hidden" name="id" value={d.id} />}
          <TextField name="title" label="Oplevering" required defaultValue={d?.title} error={save.fieldError("title")} autoFocus placeholder="Bijv. Ontwerp homepage" maxLength={160} />
          <TextAreaField name="description" label="Omschrijving" rows={2} defaultValue={d?.description ?? ""} error={save.fieldError("description")} />
          <TextField name="url" label="Link (optioneel)" defaultValue={d?.url ?? ""} error={save.fieldError("url")} placeholder="Bijv. link naar staging of map" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="dueDate" type="date" label="Geplande datum" defaultValue={d?.dueDate ?? ""} />
            <SelectField name="phaseId" label="Fase" defaultValue={d?.phaseId ?? ""} options={[{ value: "", label: "Geen" }, ...phases]} />
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
      <Modal open={!!statusFor} onClose={() => setStatusFor(null)} title={statusFor ? `${statusFor.d.title}: ${DELIVERABLE_STATUS[statusFor.status].label.toLowerCase()}` : ""}
        description={statusFor?.status === "REVISION" ? "Beschrijf wat er aangepast moet worden. De projectleider krijgt een melding." : statusFor?.status === "APPROVED" ? "De klant is akkoord. De projectleider krijgt een melding." : undefined}>
        {statusFor && (
          <form onSubmit={setStatus.onSubmit} noValidate className="space-y-4">
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="id" value={statusFor.d.id} />
            <input type="hidden" name="status" value={statusFor.status} />
            <TextAreaField name="feedback" label={statusFor.status === "REVISION" ? "Feedback van de klant" : "Opmerking (optioneel)"} rows={3} required={statusFor.status === "REVISION"} error={setStatus.fieldError("feedback")} />
            <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setStatusFor(null)}>Annuleren</Button><Button type="submit" loading={setStatus.pending}>Bevestigen</Button></div>
          </form>
        )}
      </Modal>
      <p className="mt-3 text-xs text-subtle">Mogelijke statussen: {DELIVERABLE_STATUS_KEYS.map((s) => DELIVERABLE_STATUS[s].label).join(" → ")}. Bestanden en goedkeuren door de klant zelf volgen in fase 13.</p>
    </>
  );
}

// ───────────────────────── Team ─────────────────────────

type Member = { userId: string; name: string; avatar: string | null; role: string | null; disciplines: { id: string; name: string; domain: Domain }[] };
const DOMAIN_CHIP: Record<string, string> = {
  social: "peer-checked:border-domain-social peer-checked:bg-domain-social-soft peer-checked:text-domain-social",
  web: "peer-checked:border-domain-web peer-checked:bg-domain-web-soft peer-checked:text-domain-web",
  content: "peer-checked:border-domain-content peer-checked:bg-domain-content-soft peer-checked:text-domain-content",
};

export function ProjectTeam({ projectId, canAssign, lead, members, staff, disciplines }: {
  projectId: string; canAssign: boolean; lead: { id: string; name: string; jobTitle: string | null; avatar: string | null } | null;
  members: Member[]; staff: { value: string; label: string }[]; disciplines: { id: string; name: string; domain: Domain }[];
}) {
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  const [k, setK] = useState(0);
  const { pending, run } = useRun();
  const save = useFormAction(saveMember, { onSuccess: () => setEditing(null) });
  const m = editing && editing !== "new" ? editing : null;
  return (
    <Card>
      <CardHeader title="Team" description="Samenwerking tussen vakgebieden" actions={canAssign ? <Button variant="ghost" size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Toevoegen</Button> : undefined} />
      <ul className="divide-y divide-border px-5 pb-2" aria-label="Projectteam">
        {lead && (
          <li className="flex items-center gap-3 py-2.5">
            <Avatar name={lead.name} src={lead.avatar} size="sm" />
            <span className="min-w-0 flex-1 text-[13.5px]"><Link href={`/team/${lead.id}`} className="font-medium hover:text-accent">{lead.name}</Link><span className="ml-2 text-xs font-medium text-accent">Projectleider</span></span>
          </li>
        )}
        {members.map((x) => (
          <li key={x.userId} className="group flex items-start gap-3 py-2.5">
            <Avatar name={x.name} src={x.avatar} size="sm" />
            <div className="min-w-0 flex-1">
              <Link href={`/team/${x.userId}`} className="text-[13.5px] font-medium hover:text-accent">{x.name}</Link>
              <div className="mt-1 flex flex-wrap gap-1">{x.disciplines.map((d) => <Badge key={d.id} tone={d.domain ?? "neutral"}>{d.name}</Badge>)}{x.role && <Badge>{x.role}</Badge>}</div>
            </div>
            {canAssign && (
              <span className="flex shrink-0">
                <Button variant="ghost" size="sm" onClick={() => { setK((y) => y + 1); setEditing(x); }} aria-label={`Rol van ${x.name} bewerken`}><Pencil className="size-3.5" /></Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => removeMember(projectId, x.userId))} aria-label={`${x.name} uit het team halen`}><Trash2 className="size-3.5" /></Button>
              </span>
            )}
          </li>
        ))}
        {!lead && !members.length && <li className="flex items-center gap-2 py-3 text-[13px] text-muted"><Users className="size-4" />Nog geen team.</li>}
      </ul>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={m ? `${m.name} in dit project` : "Teamlid toevoegen"} description="Kies de vakgebieden en/of vul een rol in.">
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {m ? <input type="hidden" name="userId" value={m.userId} /> : (
            <SelectField name="userId" label="Medewerker" required error={save.fieldError("userId")} options={[{ value: "", label: "Kies een collega" }, ...staff.filter((s) => !members.some((x) => x.userId === s.value))]} />
          )}
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Vakgebieden in dit project</p>
            <div className="flex flex-wrap gap-2">
              {disciplines.map((d) => (
                <label key={d.id} className="cursor-pointer">
                  <input type="checkbox" name="disciplineIds" value={d.id} defaultChecked={m?.disciplines.some((x) => x.id === d.id)} className="peer sr-only" />
                  <span className={cn("inline-flex h-8 items-center rounded-full border border-border px-3 text-[12.5px] text-muted transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                    d.domain ? DOMAIN_CHIP[d.domain] : "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent")}>{d.name}</span>
                </label>
              ))}
            </div>
          </div>
          <TextField name="role" label="Rol (optioneel)" defaultValue={m?.role ?? ""} maxLength={60} error={save.fieldError("role")} placeholder="Bijv. Fotograaf" />
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
    </Card>
  );
}

// ───────────────────────── Taken per fase ─────────────────────────

export function ProjectTasks({ projectId, clientId, tasks, phases, today, options }: {
  projectId: string; clientId: string | null; tasks: TaskRowData[]; phases: { id: string; name: string; status: string }[]; today: string; options: TaskFormOptions | null;
}) {
  const [showClosed, setShowClosed] = useState(false);
  const closed = (t: TaskRowData) => ["DONE", "APPROVED", "CANCELLED"].includes(t.status);
  const visible = showClosed ? tasks : tasks.filter((t) => !closed(t));
  const groups = [
    ...phases.map((p) => ({ key: p.id, label: p.name, status: p.status, items: visible.filter((t) => t.phase?.id === p.id) })),
    { key: "none", label: "Zonder fase", status: "", items: visible.filter((t) => !t.phase) },
  ].filter((g) => g.key !== "none" || g.items.length || !phases.length);
  const closedCount = tasks.filter(closed).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted">{tasks.length - closedCount} open{closedCount ? ` · ${closedCount} afgerond` : ""}</p>
        <div className="flex gap-2">
          {closedCount > 0 && <Button variant="ghost" size="sm" onClick={() => setShowClosed((s) => !s)}>{showClosed ? "Afgeronde verbergen" : "Afgeronde tonen"}</Button>}
          <Link href={`/taken?weergave=alle&bord=1&project=${projectId}`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-[13px] text-muted hover:text-text"><ListChecks className="size-4" />Als bord</Link>
          {options && <NewTaskButton options={options} defaults={{ projectId, clientId: clientId ?? undefined, kind: clientId ? "CLIENT" : "INTERNAL" }} stay />}
        </div>
      </div>
      {groups.map((g) => (
        <Card key={g.key}>
          <CardHeader title={g.label} description={g.status === "ACTIVE" ? "Huidige fase" : g.status === "DONE" ? "Afgerond" : undefined} />
          {g.items.length > 0 ? (
            <ul className="divide-y divide-border border-t border-border" aria-label={`Taken ${g.label}`}>{g.items.map((t) => <TaskRow key={t.id} t={t} today={today} showClient={false} />)}</ul>
          ) : <p className="border-t border-border px-4 py-3 text-[13px] text-muted">Geen {showClosed ? "" : "open "}taken.</p>}
          {options && <div className="border-t border-border p-3"><QuickAdd projectId={projectId} phaseId={g.key === "none" ? undefined : g.key} clientId={clientId ?? undefined} placeholder={`Taak toevoegen aan ${g.label.toLowerCase()}…`} label={`Taak toevoegen aan ${g.label}`} /></div>}
        </Card>
      ))}
    </div>
  );
}
