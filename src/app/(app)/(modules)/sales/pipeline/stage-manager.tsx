"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Settings2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { SidePanel } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import { deleteStageAction, moveStageAction, saveStageAction } from "../actions";

type Stage = { id: string; name: string; kind: "OPEN" | "WON" | "LOST"; probability: number };
const KIND = { OPEN: "Open", WON: "Gewonnen", LOST: "Verloren" };

function StageForm({ s, onDone }: { s?: Stage; onDone: () => void }) {
  const { onSubmit, pending, fieldError: err } = useFormAction(saveStageAction, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_8rem_6rem_auto] sm:items-end">
      {s && <input type="hidden" name="id" value={s.id} />}
      <TextField name="name" label="Naam" defaultValue={s?.name} error={err("name")} required />
      <SelectField name="kind" label="Soort" defaultValue={s?.kind ?? "OPEN"} options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
      <TextField name="probability" type="number" min={0} max={100} label="Kans %" defaultValue={s?.probability ?? 20} error={err("probability")} />
      <div className="flex gap-2"><Button type="submit" size="sm" loading={pending}>{s ? "Opslaan" : "Toevoegen"}</Button>{s && <Button type="button" size="sm" variant="secondary" onClick={onDone}>Annuleren</Button>}</div>
    </form>
  );
}

/** Pipelinefases aanpassen (masterplan §8.1: de fases moeten aanpasbaar zijn). */
export function StageManager({ stages }: { stages: Stage[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => { const r = await fn(); if (!r.ok) toast(r.message, "error"); });
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Settings2 className="size-4" />Fases</Button>
      <SidePanel open={open} onClose={() => setOpen(false)} title="Pipelinefases" description="Naam, soort en standaard verkoopkans per fase. Een fase met leads kun je niet verwijderen.">
        <ul className="mb-4 space-y-1.5" aria-label="Fases">
          {stages.map((s, i) => editing === s.id ? <li key={s.id}><StageForm s={s} onDone={() => setEditing(null)} /></li> : (
            <li key={s.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-[13.5px]">
              <button type="button" className="min-w-0 flex-1 truncate text-left hover:text-accent" onClick={() => setEditing(s.id)}>{s.name}</button>
              {s.kind !== "OPEN" && <Badge tone={s.kind === "WON" ? "success" : "neutral"}>{KIND[s.kind]}</Badge>}
              <span className="tabular w-10 text-right text-muted">{s.probability}%</span>
              <Button variant="ghost" size="sm" aria-label={`${s.name} omhoog`} disabled={i === 0} onClick={() => run(() => moveStageAction(s.id, -1))}><ArrowUp className="size-3.5" /></Button>
              <Button variant="ghost" size="sm" aria-label={`${s.name} omlaag`} disabled={i === stages.length - 1} onClick={() => run(() => moveStageAction(s.id, 1))}><ArrowDown className="size-3.5" /></Button>
              <Button variant="ghost" size="sm" aria-label={`${s.name} verwijderen`} onClick={() => run(() => deleteStageAction(s.id))}><Trash2 className="size-3.5" /></Button>
            </li>
          ))}
        </ul>
        <h3 className="mb-2 text-[13px] font-semibold">Fase toevoegen</h3>
        <StageForm key={stages.length} onDone={() => {}} />
      </SidePanel>
    </>
  );
}
