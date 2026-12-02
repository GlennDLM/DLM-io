"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { DOMAINS, type Domain } from "@/lib/navigation";
import { deleteDepartment, deleteDiscipline, saveDepartment, saveDiscipline } from "./actions";

type Dept = { id: string; name: string; sortOrder: number; users: number };
type Disc = { id: string; name: string; sortOrder: number; domain: Domain | null; users: number };

export function OrgManager({ departments, disciplines, canEdit }: { departments: Dept[]; disciplines: Disc[]; canEdit: boolean }) {
  const [dept, setDept] = useState<Dept | "new" | null>(null);
  const [disc, setDisc] = useState<Disc | "new" | null>(null);
  const [del, setDel] = useState<{ title: string; text: string; run: () => Promise<{ ok: boolean; message: string }> } | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const saveD = useFormAction(saveDepartment, { onSuccess: () => setDept(null) });
  const saveV = useFormAction(saveDiscipline, { onSuccess: () => setDisc(null) });
  const editBtns = (onEdit: () => void, onDel: () => void, label: string) => canEdit && (
    <span className="inline-flex gap-1">
      <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`${label} bewerken`}><Pencil className="size-3.5" /></Button>
      <Button variant="ghost" size="sm" onClick={onDel} aria-label={`${label} verwijderen`}><Trash2 className="size-3.5" /></Button>
    </span>
  );
  const d = dept === "new" ? null : dept;
  const v = disc === "new" ? null : disc;
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title="Afdelingen" description="Voor teamstructuur, het smoelenboek en later de planning."
          actions={canEdit && <Button size="sm" onClick={() => setDept("new")}><Plus className="size-4" />Afdeling</Button>} />
        <DataTable rows={departments} rowKey={(r) => r.id} caption="Afdelingen" empty={<EmptyState title="Nog geen afdelingen" />}
          columns={[
            { key: "n", header: "Afdeling", cell: (r) => r.name },
            { key: "u", header: "Medewerkers", align: "right", cell: (r) => r.users },
            { key: "a", header: "", align: "right", cell: (r) => editBtns(() => setDept(r), () => setDel({ title: `Afdeling ${r.name} verwijderen?`, text: r.users ? `${r.users} medewerker(s) hebben daarna geen afdeling meer.` : "Er zijn geen medewerkers aan gekoppeld.", run: () => deleteDepartment(r.id) }), r.name) },
          ]} />
      </Card>
      <Card>
        <CardHeader title="Vakgebieden" description="Gekoppeld aan een dienst krijgt een vakgebied automatisch de vaste dienstkleur."
          actions={canEdit && <Button size="sm" onClick={() => setDisc("new")}><Plus className="size-4" />Vakgebied</Button>} />
        <DataTable rows={disciplines} rowKey={(r) => r.id} caption="Vakgebieden" empty={<EmptyState title="Nog geen vakgebieden" />}
          columns={[
            { key: "n", header: "Vakgebied", cell: (r) => <Badge tone={r.domain ?? "neutral"}>{r.name}</Badge> },
            { key: "d", header: "Dienst", hideOnMobile: true, className: "text-muted", cell: (r) => (r.domain ? DOMAINS[r.domain] : "–") },
            { key: "u", header: "Medewerkers", align: "right", cell: (r) => r.users },
            { key: "a", header: "", align: "right", cell: (r) => editBtns(() => setDisc(r), () => setDel({ title: `Vakgebied ${r.name} verwijderen?`, text: "Kan alleen als er geen medewerkers aan gekoppeld zijn.", run: () => deleteDiscipline(r.id) }), r.name) },
          ]} />
      </Card>

      <Modal open={!!dept} onClose={() => setDept(null)} title={d ? "Afdeling bewerken" : "Nieuwe afdeling"}>
        <form key={d?.id ?? "new"} onSubmit={saveD.onSubmit} noValidate className="space-y-4">
          {d && <input type="hidden" name="id" value={d.id} />}
          <TextField name="name" label="Naam" required defaultValue={d?.name} error={saveD.fieldError("name")} />
          <TextField name="sortOrder" type="number" label="Volgorde" defaultValue={d?.sortOrder ?? 100} error={saveD.fieldError("sortOrder")} hint="Laagste nummer staat bovenaan" />
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setDept(null)}>Annuleren</Button><Button type="submit" loading={saveD.pending}>Opslaan</Button></div>
        </form>
      </Modal>
      <Modal open={!!disc} onClose={() => setDisc(null)} title={v ? "Vakgebied bewerken" : "Nieuw vakgebied"}>
        <form key={v?.id ?? "new"} onSubmit={saveV.onSubmit} noValidate className="space-y-4">
          {v && <input type="hidden" name="id" value={v.id} />}
          <TextField name="name" label="Naam" required defaultValue={v?.name} error={saveV.fieldError("name")} />
          <SelectField name="domain" label="Dienst (bepaalt de kleur)" defaultValue={v?.domain ?? ""}
            options={[{ value: "", label: "Geen dienst (neutraal)" }, ...(Object.keys(DOMAINS) as Domain[]).map((k) => ({ value: k, label: DOMAINS[k] }))]} />
          <TextField name="sortOrder" type="number" label="Volgorde" defaultValue={v?.sortOrder ?? 100} error={saveV.fieldError("sortOrder")} />
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setDisc(null)}>Annuleren</Button><Button type="submit" loading={saveV.pending}>Opslaan</Button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!del} title={del?.title ?? ""} description={del?.text} confirmLabel="Verwijderen" loading={pending}
        onCancel={() => setDel(null)} onConfirm={() => { const x = del; setDel(null); if (x) start(async () => { const r = await x.run(); toast(r.message, r.ok ? "success" : "error"); }); }} />
    </div>
  );
}
