"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { BlocksEditor } from "@/components/report/blocks-editor";
import { ReportView } from "@/components/report/report-view";
import { REPORT_TYPES, reportTypeLabel, type Block } from "@/lib/reports";
import { createTemplateAction, deleteTemplateAction, updateTemplateAction } from "../actions";

const typeOptions = Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }));

export function NewTemplateButton() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Nieuw sjabloon</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nieuw sjabloon" description="Je begint met een voorblad en voegt daarna blokken toe.">
        <form className="space-y-4" aria-label="Nieuw sjabloon" onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setPending(true);
          const res = await createTemplateAction({ name: fd.get("name"), type: fd.get("type"), description: fd.get("description") || null, isActive: true });
          setPending(false);
          setErrors(res.ok ? {} : res.fieldErrors ?? {});
          toast(res.message, res.ok ? "success" : "error");
          if (res.ok && res.data) router.push(`/rapportages/sjablonen/${res.data.id}`);
        }}>
          <TextField name="name" label="Naam" required error={errors.name} />
          <SelectField name="type" label="Type" defaultValue="marketing" options={typeOptions} />
          <TextAreaField name="description" label="Omschrijving (optioneel)" rows={2} />
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Annuleren</Button><Button type="submit" loading={pending}>Aanmaken</Button></div>
        </form>
      </Modal>
    </>
  );
}

type Tpl = { id: string; name: string; type: string; description: string | null; isActive: boolean; blocks: Block[]; reports: number; schedules: number };

export function TemplateEditor({ t }: { t: Tpl }) {
  const router = useRouter();
  const toast = useToast();
  const [blocks, setBlocks] = useState<Block[]>(t.blocks);
  const [name, setName] = useState(t.name);
  const [type, setType] = useState(t.type);
  const [description, setDescription] = useState(t.description ?? "");
  const [active, setActive] = useState(t.isActive);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const save = async () => {
    setPending(true);
    const res = await updateTemplateAction(t.id, { name, type, description: description || null, isActive: active }, blocks);
    setPending(false);
    setErrors(res.ok ? {} : res.fieldErrors ?? {});
    toast(res.message, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
  };

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="min-w-0 space-y-5">
        <Card>
          <CardHeader title="Gegevens" description={`Gebruikt in ${t.reports} rapportage${t.reports === 1 ? "" : "s"}${t.schedules ? ` en ${t.schedules} planning${t.schedules === 1 ? "" : "en"}` : ""}.`} />
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <TextField label="Naam" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
            <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)} options={typeOptions} />
            <TextAreaField label="Omschrijving" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} containerClassName="sm:col-span-2" />
            <div className="sm:col-span-2"><Checkbox label="Actief (te kiezen bij een nieuwe rapportage)" checked={active} onChange={(e) => setActive(e.target.checked)} /></div>
          </div>
        </Card>
        <BlocksEditor blocks={blocks} onChange={setBlocks} features={{ template: true }} selected={selected} onSelect={setSelected} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" onClick={() => setConfirm(true)}><Trash2 className="size-4" />Verwijderen</Button>
          <Button loading={pending} onClick={save}>Sjabloon opslaan</Button>
        </div>
      </div>
      <div className="min-w-0">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-xl border border-border bg-bg p-4 sm:p-6">
          <ReportView data={{ title: name || "Sjabloon", typeLabel: reportTypeLabel(type), clientName: "Voorbeeldklant", periodLabel: "periode", blocks }} logoUrl={null} images={{}} highlight={selected} onSelect={setSelected} />
        </div>
      </div>
      <ConfirmDialog open={confirm} title="Sjabloon verwijderen?" confirmLabel="Verwijderen"
        description="Bestaande rapportages blijven ongewijzigd. Wordt het sjabloon nog gebruikt in de planning, dan kan verwijderen niet; zet het dan op inactief."
        onCancel={() => setConfirm(false)} onConfirm={async () => { const res = await deleteTemplateAction(t.id); toast(res.message, res.ok ? "success" : "error"); setConfirm(false); if (res.ok) router.push("/rapportages/sjablonen"); }} />
    </div>
  );
}
