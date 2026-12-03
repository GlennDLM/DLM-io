"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LayoutTemplate, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { removeTemplate, saveTemplateAction } from "../actions";

type Template = { id: string; name: string; projectType: string; description: string | null; isActive: boolean; projects: number; phases: { name: string; tasks: number }[]; phasesText: string };

export function TemplateManager({ templates }: { templates: Template[] }) {
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const [k, setK] = useState(0);
  const [removing, setRemoving] = useState<Template | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = useFormAction(saveTemplateAction, { onSuccess: () => { setEditing(null); router.refresh(); } });
  const t = editing && editing !== "new" ? editing : null;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Nieuwe template</Button></div>
      {templates.length === 0 ? <Card><EmptyState icon={LayoutTemplate} title="Nog geen templates" description="Maak een template met fases en standaardtaken." /></Card> : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label="Templates">
          {templates.map((x) => (
            <li key={x.id}>
              <Card className="flex h-full flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-medium">{x.name}</p><p className="text-xs text-muted">{x.projectType}{x.projects ? ` · ${x.projects} ${x.projects === 1 ? "project" : "projecten"}` : ""}</p></div>
                  {!x.isActive && <Badge>Niet actief</Badge>}
                </div>
                {x.description && <p className="mt-2 text-[13px] text-muted">{x.description}</p>}
                <ol className="mt-3 flex flex-wrap items-center gap-1 text-[12.5px]">
                  {x.phases.map((p, i) => <li key={i} className="flex items-center gap-1">{i > 0 && <span className="text-subtle">→</span>}<span className="rounded bg-surface-2 px-1.5 py-0.5">{p.name}{p.tasks ? <span className="text-subtle"> · {p.tasks}</span> : null}</span></li>)}
                </ol>
                <div className="mt-auto flex justify-end gap-1 pt-3">
                  <Button variant="ghost" size="sm" onClick={() => { setK((y) => y + 1); setEditing(x); }} aria-label={`${x.name} bewerken`}><Pencil className="size-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(x)} aria-label={`${x.name} verwijderen`}><Trash2 className="size-3.5" /></Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} size="lg" title={t ? `Template ${t.name}` : "Nieuwe template"}>
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          {t && <input type="hidden" name="id" value={t.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="name" label="Naam" required defaultValue={t?.name} error={save.fieldError("name")} maxLength={80} />
            <TextField name="projectType" label="Projecttype" required defaultValue={t?.projectType} error={save.fieldError("projectType")} maxLength={60} placeholder="Bijv. Website" />
          </div>
          <TextField name="description" label="Omschrijving" defaultValue={t?.description ?? ""} error={save.fieldError("description")} maxLength={500} />
          <TextAreaField name="phasesText" label="Fases en standaardtaken" rows={10} required defaultValue={t?.phasesText ?? "Intake\n- Intakegesprek\nUitvoering\nOplevering"}
            error={save.fieldError("phasesText")} className="font-mono text-[13px]"
            hint="Eén fase per regel. Taken die bij die fase horen eronder, beginnend met een streepje (-)." />
          <Checkbox name="isActive" label="Actief (kiesbaar bij een nieuw project)" defaultChecked={t?.isActive ?? true} />
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!removing} title={`Template ${removing?.name ?? ""} verwijderen?`} confirmLabel="Verwijderen" loading={pending}
        description="Projecten die met deze template zijn gemaakt, houden hun fases en taken."
        onCancel={() => setRemoving(null)} onConfirm={() => start(async () => { const r = await removeTemplate(removing!.id); toast(r.message, r.ok ? "success" : "error"); setRemoving(null); router.refresh(); })} />
    </>
  );
}
