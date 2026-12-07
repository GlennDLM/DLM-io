"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Ban, Check, Copy, Download, ExternalLink, KeyRound, Pencil, Plus, RotateCcw, Trash2, Undo2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import type { ActionResult } from "@/lib/action-result";
import { formatBytes, formatDateTime } from "@/lib/format";
import { ITEM_KIND, ITEM_STATUS, type ItemKind, type ItemStatus } from "@/lib/onboarding";
import type { OnboardingFormOptions } from "@/server/onboarding";
import {
  addTemplateAction, deleteOnboardingAction, regenerateTokenAction, removeItemAction, reviewItemAction, saveHeaderAction, saveItemAction, setStatusAction,
} from "../actions";
import { OnboardingFields, type OnboardingHeader } from "../onboarding-fields";

export type UiItem = {
  id: string; title: string; category: string; kind: ItemKind; instructions: string | null; link: string | null; required: boolean; blocksProject: boolean;
  status: ItemStatus; answer: string | null; reviewNote: string | null; deliveredAt: string | null; files: { id: string; name: string; size: number }[];
};

function useRun() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) => start(async () => {
    const r = await fn();
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { after?.(); router.refresh(); }
  });
  return { pending, run, router, toast };
}

export function IntakeLink({ id, url, active, canEdit }: { id: string; url: string; active: boolean; canEdit: boolean }) {
  const { pending, run, toast } = useRun();
  const [confirm, setConfirm] = useState(false);
  if (!active) return <p className="px-4 pb-4 text-[13px] text-muted">De klantlink werkt niet zolang de onboarding geannuleerd is.</p>;
  return (
    <div className="space-y-2 px-4 pb-4">
      <div className="flex items-center gap-2">
        <input readOnly value={url} aria-label="Intakelink" className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-[12.5px]" onFocus={(e) => e.currentTarget.select()} />
        <Button size="sm" variant="secondary" aria-label="Link kopiëren" onClick={async () => { try { await navigator.clipboard.writeText(url); toast("Link gekopieerd.", "success"); } catch { toast("Kopiëren lukt niet; selecteer de link handmatig.", "error"); } }}><Copy className="size-4" /></Button>
        <a href={url} target="_blank" rel="noopener" className="inline-flex size-8 items-center justify-center rounded-md border border-border hover:bg-surface-2" aria-label="Intakepagina openen"><ExternalLink className="size-4" /></a>
      </div>
      <p className="text-[12px] text-muted">Deel deze link met de klant. Wie de link heeft, kan aanleveren; deel hem alleen met de juiste contactpersonen.</p>
      {canEdit && <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}><KeyRound className="size-4" />Nieuwe link maken</Button>}
      <ConfirmDialog open={confirm} title="Nieuwe klantlink maken?" description="De huidige link werkt daarna direct niet meer. Stuur de klant de nieuwe link." confirmLabel="Nieuwe link" tone="primary"
        loading={pending} onCancel={() => setConfirm(false)} onConfirm={() => run(() => regenerateTokenAction(id), () => setConfirm(false))} />
    </div>
  );
}

export function OnboardingStatusActions({ id, status, canEdit, canDelete }: { id: string; status: "OPEN" | "COMPLETED" | "CANCELLED"; canEdit: boolean; canDelete: boolean }) {
  const { pending, run, router } = useRun();
  const [dialog, setDialog] = useState<null | "cancel" | "delete">(null);
  return (
    <div className="flex flex-wrap gap-2">
      {canEdit && status !== "CANCELLED" && <Button size="sm" variant="secondary" onClick={() => setDialog("cancel")}><Ban className="size-4" />Annuleren</Button>}
      {canEdit && status === "CANCELLED" && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => setStatusAction(id, "OPEN"))}><RotateCcw className="size-4" />Heropenen</Button>}
      {canDelete && <Button size="sm" variant="ghost" onClick={() => setDialog("delete")}><Trash2 className="size-4" />Verwijderen</Button>}
      <ConfirmDialog open={dialog === "cancel"} title="Onboarding annuleren?" description="De klantlink werkt daarna niet meer. Je kunt de onboarding later heropenen." confirmLabel="Onboarding annuleren"
        loading={pending} onCancel={() => setDialog(null)} onConfirm={() => run(() => setStatusAction(id, "CANCELLED"), () => setDialog(null))} />
      <ConfirmDialog open={dialog === "delete"} title="Onboarding verwijderen?" description="De onboarding gaat naar de prullenbak en kan daar worden teruggezet." confirmLabel="Verwijderen"
        loading={pending} onCancel={() => setDialog(null)} onConfirm={() => run(() => deleteOnboardingAction(id), () => router.push("/klanten/onboarding"))} />
    </div>
  );
}

export function HeaderForm({ id, v, options }: { id: string; v: OnboardingHeader; options: OnboardingFormOptions }) {
  const router = useRouter();
  const { onSubmit, pending, fieldError } = useFormAction(saveHeaderAction.bind(null, id), { onSuccess: () => router.refresh() });
  return (
    <form onSubmit={onSubmit} noValidate aria-label="Gegevens onboarding" className="space-y-4 px-4 pb-4">
      <OnboardingFields v={v} options={options} err={fieldError} withClient={false} />
      <div className="flex justify-end"><Button type="submit" size="sm" loading={pending}>Opslaan</Button></div>
    </form>
  );
}

type Draft = { title: string; category: string; kind: ItemKind; instructions: string; link: string; required: boolean; blocksProject: boolean };
const emptyDraft: Draft = { title: "", category: "Algemeen", kind: "INFO", instructions: "", link: "", required: true, blocksProject: false };

function ItemModal({ onboardingId, item, open, onClose }: { onboardingId: string; item: UiItem | null; open: boolean; onClose: () => void }) {
  const { pending, run } = useRun();
  const [d, setD] = useState<Draft>(item ? { title: item.title, category: item.category, kind: item.kind, instructions: item.instructions ?? "", link: item.link ?? "", required: item.required, blocksProject: item.blocksProject } : emptyDraft);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD((s) => ({ ...s, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));
  return (
    <Modal open={open} onClose={onClose} title={item ? "Onderdeel bewerken" : "Onderdeel toevoegen"}
      footer={<><Button variant="secondary" onClick={onClose}>Annuleren</Button><Button loading={pending} onClick={() => run(async () => {
        const r = await saveItemAction(onboardingId, item?.id ?? null, { ...d, instructions: d.instructions || null, link: d.link || null });
        setErrs(!r.ok ? r.fieldErrors ?? {} : {});
        return r;
      }, onClose)}>Opslaan</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Titel" required value={d.title} onChange={set("title")} error={errs.title} containerClassName="sm:col-span-2" />
        <TextField label="Categorie" value={d.category} onChange={set("category")} error={errs.category} />
        <SelectField label="Soort" value={d.kind} onChange={set("kind")} options={Object.entries(ITEM_KIND).map(([value, label]) => ({ value, label }))} />
        <TextAreaField label="Instructie voor de klant" rows={4} value={d.instructions} onChange={set("instructions")} error={errs.instructions} hint="{email} wordt vervangen door het algemene e-mailadres" containerClassName="sm:col-span-2" />
        <TextField label="Link (optioneel)" value={d.link} onChange={set("link")} error={errs.link} placeholder="https://" containerClassName="sm:col-span-2" />
        <Checkbox label="Verplicht" checked={d.required} onChange={set("required")} />
        <Checkbox label="Blokkeert het project zolang het ontbreekt" checked={d.blocksProject} onChange={set("blocksProject")} />
      </div>
    </Modal>
  );
}

export function ItemsPanel({ onboardingId, items, canEdit, templates, cancelled }: { onboardingId: string; items: UiItem[]; canEdit: boolean; templates: { id: string; name: string }[]; cancelled: boolean }) {
  const { pending, run } = useRun();
  const [edit, setEdit] = useState<UiItem | null | "new">(null);
  const [reject, setReject] = useState<UiItem | null>(null);
  const [note, setNote] = useState("");
  const [remove, setRemove] = useState<UiItem | null>(null);
  const categories = [...new Set(items.map((i) => i.category))];
  const editable = canEdit && !cancelled;
  const review = (it: UiItem, status: ItemStatus) => run(() => reviewItemAction(it.id, { status }));
  return (
    <div className="space-y-4">
      {categories.map((cat) => (
        <Card key={cat}>
          <CardHeader title={cat} />
          <ul className="divide-y divide-border border-t border-border" aria-label={cat}>
            {items.filter((i) => i.category === cat).map((it) => (
              <li key={it.id} className="px-4 py-3" aria-label={it.title}>
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-medium">{it.title}</span>
                      <span className="text-[12px] text-muted">{ITEM_KIND[it.kind]}{!it.required ? " · optioneel" : ""}</span>
                      {it.blocksProject && <Badge tone="danger">blokkeert project</Badge>}
                    </div>
                    {it.instructions && <p className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{it.instructions}</p>}
                  </div>
                  <Badge tone={ITEM_STATUS[it.status].tone}>{ITEM_STATUS[it.status].label}</Badge>
                </div>
                {(it.answer || it.files.length > 0) && (
                  <div className="mt-2 rounded-md bg-surface-2/60 px-3 py-2 text-[13px]">
                    {it.answer && <p className="whitespace-pre-wrap">{it.answer}</p>}
                    {it.files.length > 0 && <ul className="mt-1 space-y-0.5">{it.files.map((f) => <li key={f.id}><a href={`/klanten/onboarding/${onboardingId}/bestanden/${f.id}`} className="inline-flex items-center gap-1 hover:text-accent"><Download className="size-3.5" />{f.name}</a> <span className="text-[12px] text-muted">{formatBytes(f.size)}</span></li>)}</ul>}
                    {it.deliveredAt && <p className="mt-1 text-[12px] text-muted">Aangeleverd {formatDateTime(it.deliveredAt)}</p>}
                  </div>
                )}
                {it.status === "REJECTED" && it.reviewNote && <p className="mt-1.5 text-[12.5px] text-danger">Afgekeurd: {it.reviewNote}</p>}
                {editable && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {it.status !== "APPROVED" && <Button size="sm" variant="secondary" loading={pending} onClick={() => review(it, "APPROVED")}><Check className="size-4" />Gecontroleerd</Button>}
                    {it.status === "DELIVERED" && <Button size="sm" variant="secondary" onClick={() => { setNote(""); setReject(it); }}><X className="size-4" />Afkeuren</Button>}
                    {it.status !== "NOT_NEEDED" && it.status !== "APPROVED" && <Button size="sm" variant="ghost" loading={pending} onClick={() => review(it, "NOT_NEEDED")}>Niet nodig</Button>}
                    {(it.status === "APPROVED" || it.status === "NOT_NEEDED" || it.status === "OPEN") && <Button size="sm" variant="ghost" loading={pending} onClick={() => review(it, "REQUESTED")}><Undo2 className="size-4" />Opnieuw aanvragen</Button>}
                    <Button size="sm" variant="ghost" aria-label={`${it.title} bewerken`} onClick={() => setEdit(it)}><Pencil className="size-4" /></Button>
                    <Button size="sm" variant="ghost" aria-label={`${it.title} verwijderen`} onClick={() => setRemove(it)}><Trash2 className="size-4" /></Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
      {!items.length && <Card className="p-5 text-[13px] text-muted">Nog geen onderdelen. Voeg een template of losse onderdelen toe.</Card>}
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEdit("new")}><Plus className="size-4" />Onderdeel</Button>
          <select aria-label="Template toevoegen" defaultValue="" className="h-8 rounded-md border border-border bg-surface px-2 text-[13px]"
            onChange={(e) => { const t = e.target.value; e.target.value = ""; if (t) run(() => addTemplateAction(onboardingId, t)); }}>
            <option value="">Template toevoegen…</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      )}
      {edit && <ItemModal key={edit === "new" ? "new" : edit.id} onboardingId={onboardingId} item={edit === "new" ? null : edit} open onClose={() => setEdit(null)} />}
      <Modal open={!!reject} onClose={() => setReject(null)} title={`Afkeuren: ${reject?.title ?? ""}`} description="De klant ziet deze toelichting op de intakepagina en kan opnieuw aanleveren."
        footer={<><Button variant="secondary" onClick={() => setReject(null)}>Annuleren</Button><Button variant="danger" loading={pending} onClick={() => reject && run(() => reviewItemAction(reject.id, { status: "REJECTED", note }), () => setReject(null))}>Afkeuren</Button></>}>
        <TextAreaField label="Wat is er nog nodig?" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
      <ConfirmDialog open={!!remove} title="Onderdeel verwijderen?" description="Gebruik liever Niet nodig als de klant er al iets voor heeft aangeleverd." confirmLabel="Verwijderen"
        loading={pending} onCancel={() => setRemove(null)} onConfirm={() => remove && run(() => removeItemAction(remove.id), () => setRemove(null))} />
    </div>
  );
}
