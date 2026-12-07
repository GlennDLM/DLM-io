"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { formatCents } from "@/lib/format";
import { clientRateAction, saveRateAction } from "../losse-uren/actions";

type Rate = { id: string; name: string; cents: number; isDefault: boolean; isActive: boolean; clients: number; used: number };

export function RatesManager({ rates, clients, canEdit }: { rates: Rate[]; clients: { id: string; name: string; rateId: string | null }[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<Rate | "new" | null>(null);
  const [k, setK] = useState(0);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = useFormAction(saveRateAction, { onSuccess: () => { setEditing(null); router.refresh(); } });
  const r = editing && editing !== "new" ? editing : null;
  const def = rates.find((x) => x.isDefault);
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Uurtarieven" description="Bedragen exclusief btw. Het standaardtarief geldt als een klant geen eigen tarief heeft."
          actions={canEdit ? <Button size="sm" onClick={() => { setK((x) => x + 1); setEditing("new"); }}><Plus className="size-4" />Tarief</Button> : undefined} />
        {rates.length === 0 ? <EmptyState title="Nog geen tarieven" description="Stel minstens een standaardtarief in; Arshed heeft dat nodig om losse uren declarabel goed te keuren." /> : (
          <ul className="divide-y divide-border border-t border-border" aria-label="Uurtarieven">
            {rates.map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-5 py-3 text-[13.5px]">
                <span className="min-w-0 flex-1"><span className="font-medium">{x.name}</span>{x.isDefault && <Badge tone="accent" className="ml-2">Standaard</Badge>}{!x.isActive && <Badge className="ml-2">Niet actief</Badge>}
                  <span className="block text-xs text-muted">{x.clients ? `${x.clients} ${x.clients === 1 ? "klant" : "klanten"}` : "Geen klanten"}{x.used ? ` · ${x.used}× gebruikt` : ""}</span></span>
                <span className="tabular font-medium">{formatCents(x.cents)} / uur</span>
                {canEdit && <Button variant="ghost" size="sm" onClick={() => { setK((y) => y + 1); setEditing(x); }} aria-label={`${x.name} bewerken`}><Pencil className="size-3.5" /></Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title="Afwijkend tarief per klant" description={`Klanten zonder eigen tarief gebruiken ${def ? `${def.name} (${formatCents(def.cents)})` : "het standaardtarief"}. Wijzigingen gelden voor nieuw goed te keuren uren.`} />
        {clients.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen klanten.</p> : (
          <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto border-t border-border" aria-label="Tarief per klant">
            {clients.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <select defaultValue={c.rateId ?? ""} disabled={!canEdit || pending} aria-label={`Tarief voor ${c.name}`}
                  onChange={(e) => start(async () => { const x = await clientRateAction(c.id, e.target.value); toast(x.message, x.ok ? "success" : "error"); router.refresh(); })}
                  className="h-8 max-w-[14rem] rounded-md border border-border bg-surface pl-2 pr-7 text-[13px]">
                  <option value="">Standaard</option>
                  {rates.filter((x) => x.isActive || x.id === c.rateId).map((x) => <option key={x.id} value={x.id}>{x.name} – {formatCents(x.cents)}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={r ? `Tarief ${r.name}` : "Nieuw tarief"}>
        <form key={k} onSubmit={save.onSubmit} noValidate className="space-y-4">
          {r && <input type="hidden" name="id" value={r.id} />}
          <TextField name="name" label="Naam" required defaultValue={r?.name} error={save.fieldError("name")} placeholder="Bijv. Standaard of Drone" maxLength={60} autoFocus />
          <TextField name="amount" label="Uurtarief (€, excl. btw)" required defaultValue={r ? (r.cents / 100).toLocaleString("nl-NL", { minimumFractionDigits: 2 }) : ""} error={save.fieldError("amount")} inputMode="decimal" />
          <Checkbox name="isDefault" label="Standaardtarief" defaultChecked={r?.isDefault ?? rates.length === 0} />
          <Checkbox name="isActive" label="Actief" defaultChecked={r?.isActive ?? true} />
          <p className="text-xs text-muted">Al goedgekeurde uren houden het tarief van het moment van goedkeuren.</p>
          <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
        </form>
      </Modal>
    </div>
  );
}
