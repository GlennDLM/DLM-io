"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FilePlus, Pencil, Trash2, UserCheck } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/cn";
import type { LeadFormOptions } from "@/server/sales";
import { addActivityAction, convertLeadAction, deleteLeadAction, moveLeadAction } from "../../actions";
import { LeadForm, type LeadValues } from "../../lead-form";

export function LeadActions({ lead, options, canEdit, canDelete, canQuote, canConvert }: {
  lead: LeadValues & { id: string }; options: LeadFormOptions; canEdit: boolean; canDelete: boolean; canQuote: boolean; canConvert: boolean;
}) {
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "convert" | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      {canQuote && <Link href={`/sales/offertes/nieuw?lead=${lead.id}`} className={buttonClasses("primary", "sm")}><FilePlus className="size-4" />Offerte maken</Link>}
      {canConvert && <Button size="sm" variant="secondary" onClick={() => setConfirm("convert")}><UserCheck className="size-4" />Omzetten naar klant</Button>}
      {canEdit && <Button size="sm" variant="secondary" onClick={() => setEdit(true)}><Pencil className="size-4" />Bewerken</Button>}
      {canDelete && <Button size="sm" variant="ghost" aria-label="Lead verwijderen" onClick={() => setConfirm("delete")}><Trash2 className="size-4" /></Button>}
      <Modal open={edit} onClose={() => setEdit(false)} title={lead.kind === "OPPORTUNITY" ? "Kans bewerken" : "Lead bewerken"} size="lg">
        {edit && <LeadForm lead={lead} options={options} onDone={() => setEdit(false)} />}
      </Modal>
      <ConfirmDialog open={confirm === "convert"} tone="primary" title="Omzetten naar klant?" confirmLabel="Omzetten" loading={pending}
        description="Er wordt een klantdossier aangemaakt met deze gegevens en contactpersoon. Bestaat de klant al (zelfde KvK-nummer of naam), dan wordt de lead daaraan gekoppeld: er komt nooit een tweede dossier."
        onCancel={() => setConfirm(null)}
        onConfirm={() => start(async () => {
          const r = await convertLeadAction(lead.id);
          toast(r.message, r.ok ? "success" : "error");
          setConfirm(null);
          if (r.ok) router.refresh();
        })} />
      <ConfirmDialog open={confirm === "delete"} title="Lead verwijderen?" confirmLabel="Verwijderen" loading={pending}
        description="De lead gaat naar de prullenbak en kan daar worden hersteld."
        onCancel={() => setConfirm(null)}
        onConfirm={() => start(async () => {
          const r = await deleteLeadAction(lead.id);
          toast(r.message, r.ok ? "success" : "error");
          if (r.ok) router.push("/sales/leads");
          setConfirm(null);
        })} />
    </div>
  );
}

type Stage = { id: string; name: string; kind: "OPEN" | "WON" | "LOST" };

/** Fasebalk: klik op een fase om de lead te verplaatsen (Verloren vraagt een reden). */
export function StageSelect({ leadId, stageId, stages }: { leadId: string; stageId: string; stages: Stage[] }) {
  const [lost, setLost] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const current = stages.findIndex((s) => s.id === stageId);
  const go = (id: string, why?: string) => start(async () => {
    const r = await moveLeadAction(leadId, id, why);
    if (!r.ok) { if (lost) setErr(r.message); else toast(r.message, "error"); return; }
    toast(r.message, "success"); setLost(null); router.refresh();
  });
  return (
    <nav aria-label="Pipelinefase" className="overflow-x-auto">
      <ol className="flex min-w-max gap-1">
        {stages.map((s, i) => (
          <li key={s.id}>
            <button type="button" disabled={pending || s.id === stageId} aria-current={s.id === stageId ? "step" : undefined}
              onClick={() => (s.kind === "LOST" ? (setLost(s.id), setReason(""), setErr(undefined)) : go(s.id))}
              className={cn("rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors",
                s.id === stageId ? (s.kind === "WON" ? "bg-success text-white" : s.kind === "LOST" ? "bg-subtle text-white" : "bg-accent text-white")
                  : i < current && s.kind === "OPEN" ? "bg-accent-soft text-accent hover:bg-accent-soft/70" : "bg-surface-2 text-muted hover:text-text")}>
              {s.name}
            </button>
          </li>
        ))}
      </ol>
      <Modal open={!!lost} onClose={() => setLost(null)} title="Waarom verloren of gestopt?" size="sm"
        footer={<><Button variant="secondary" onClick={() => setLost(null)}>Annuleren</Button><Button loading={pending} onClick={() => (reason.trim() ? go(lost!, reason.trim()) : setErr("Geef een reden op"))}>Opslaan</Button></>}>
        <TextAreaField label="Reden" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} error={err} />
      </Modal>
    </nav>
  );
}

export function ActivityForm({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [key, setKey] = useState(0);
  const { onSubmit, pending, fieldError: err } = useFormAction(addActivityAction.bind(null, leadId), { onSuccess: () => { setKey((k) => k + 1); router.refresh(); } });
  return (
    <form key={key} onSubmit={onSubmit} noValidate className="grid gap-3 rounded-md border border-border bg-surface-2/40 p-3 sm:grid-cols-[10rem_1fr]">
      <SelectField name="type" label="Soort" defaultValue="CALL" options={[{ value: "CALL", label: "Telefoongesprek" }, { value: "EMAIL", label: "E-mail" }, { value: "MEETING", label: "Afspraak" }, { value: "NOTE", label: "Notitie" }]} />
      <TextAreaField name="body" label="Wat is er besproken?" rows={2} error={err("body")} />
      <TextField name="followUpAt" type="date" label="Volgende opvolging (optioneel)" />
      <div className="flex items-end justify-end"><Button type="submit" size="sm" loading={pending}>Vastleggen</Button></div>
    </form>
  );
}
