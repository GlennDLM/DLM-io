"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/controls";
import { Dropdown, MenuItem } from "@/components/ui/dropdown-menu";
import { SelectField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { REPORT_FREQUENCY, type ReportFrequencyKey } from "@/lib/reports";
import { deleteScheduleAction, runScheduleAction, saveScheduleAction } from "../actions";

type Opt = { id: string; name: string };
type Options = { clients: Opt[]; templates: Opt[]; staff: Opt[] };
type Schedule = { id: string; title: string; clientId: string; templateId: string; frequency: ReportFrequencyKey; startDate: string; dueDays: number; ownerId: string | null; reviewerId: string | null; active: boolean };

function ScheduleModal({ open, onClose, options, s }: { open: boolean; onClose: () => void; options: Options; s?: Schedule }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const staff = [{ value: "", label: "Niemand" }, ...options.staff.map((x) => ({ value: x.id, label: x.name }))];
  return (
    <Modal open={open} onClose={onClose} title={s ? "Planning bewerken" : "Terugkerende rapportage"} description="Na afloop van elke periode wordt een rapportage klaargezet vanuit het sjabloon, met de deadline een aantal dagen na het einde van de periode.">
      <form className="grid gap-4 sm:grid-cols-2" aria-label="Planning" onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setPending(true);
        const res = await saveScheduleAction(s?.id ?? null, {
          title: fd.get("title"), clientId: fd.get("clientId"), templateId: fd.get("templateId"), frequency: fd.get("frequency"), startDate: fd.get("startDate"),
          dueDays: Number(fd.get("dueDays") || 0), ownerId: fd.get("ownerId") || null, reviewerId: fd.get("reviewerId") || null, active: fd.get("active") === "on",
        });
        setPending(false);
        setErrors(res.ok ? {} : res.fieldErrors ?? {});
        toast(res.message, res.ok ? "success" : "error");
        if (res.ok) { onClose(); router.refresh(); }
      }}>
        <TextField name="title" label="Titel" required defaultValue={s?.title} placeholder="Maandrapportage" hint="De periode wordt er automatisch achter gezet." error={errors.title} containerClassName="sm:col-span-2" />
        <SelectField name="clientId" label="Klant" required defaultValue={s?.clientId ?? ""} error={errors.clientId} options={[{ value: "", label: "Kies een klant" }, ...options.clients.map((c) => ({ value: c.id, label: c.name }))]} />
        <SelectField name="templateId" label="Sjabloon" required defaultValue={s?.templateId ?? options.templates[0]?.id} error={errors.templateId} options={options.templates.map((t) => ({ value: t.id, label: t.name }))} />
        <SelectField name="frequency" label="Frequentie" defaultValue={s?.frequency ?? "MONTHLY"} options={Object.entries(REPORT_FREQUENCY).map(([value, label]) => ({ value, label }))} />
        <TextField name="startDate" type="date" label="Eerste periode vanaf" required defaultValue={s?.startDate} error={errors.startDate} hint="Wordt afgerond op het begin van de maand, het kwartaal of het jaar." />
        <TextField name="dueDays" type="number" min={0} max={60} label="Deadline (dagen na periode)" defaultValue={s?.dueDays ?? 7} error={errors.dueDays} />
        <SelectField name="ownerId" label="Verantwoordelijk" defaultValue={s?.ownerId ?? ""} options={staff} />
        <SelectField name="reviewerId" label="Controleert" defaultValue={s?.reviewerId ?? ""} options={staff} />
        <div className="sm:col-span-2"><Checkbox name="active" label="Actief" defaultChecked={s?.active ?? true} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={onClose}>Annuleren</Button><Button type="submit" loading={pending}>Opslaan</Button></div>
      </form>
    </Modal>
  );
}

export function ScheduleButton({ options }: { options: Options }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Terugkerende rapportage</Button>
      {open && <ScheduleModal open onClose={() => setOpen(false)} options={options} />}
    </>
  );
}

export function ScheduleActions({ id, schedule, options, runOnly }: { id: string; schedule?: Schedule; options?: Options; runOnly?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [stop, setStop] = useState(false);
  const [busy, setBusy] = useState(false);
  const runNow = async () => { setBusy(true); const res = await runScheduleAction(id); setBusy(false); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.refresh(); };
  if (runOnly) return <Button size="sm" variant="secondary" loading={busy} onClick={runNow}><Play className="size-3.5" />Nu aanmaken</Button>;
  return (
    <>
      <Dropdown label="Acties" trigger={({ toggle }) => <Button size="sm" variant="ghost" onClick={toggle} aria-label={`Acties voor ${schedule?.title ?? "planning"}`}><MoreHorizontal className="size-4" /></Button>}>
        {(close: () => void) => (
          <>
            <MenuItem icon={Pencil} onSelect={() => { close(); setEdit(true); }}>Bewerken</MenuItem>
            {schedule?.active && <MenuItem icon={Play} onSelect={() => { close(); void runNow(); }}>Afgelopen periode nu aanmaken</MenuItem>}
            <MenuItem icon={Square} onSelect={() => { close(); setStop(true); }}>Planning stoppen</MenuItem>
          </>
        )}
      </Dropdown>
      {edit && schedule && options && <ScheduleModal open onClose={() => setEdit(false)} options={options} s={schedule} />}
      <ConfirmDialog open={stop} title="Planning stoppen?" confirmLabel="Stoppen" description="Er worden geen nieuwe rapportages meer klaargezet. Bestaande rapportages blijven bestaan."
        onCancel={() => setStop(false)} onConfirm={async () => { const res = await deleteScheduleAction(id); toast(res.message, res.ok ? "success" : "error"); setStop(false); if (res.ok) router.refresh(); }} />
    </>
  );
}
