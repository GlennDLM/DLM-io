"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatCents, parseEuroToCents } from "@/lib/format";
import { INTERVAL_LABEL, INTERVAL_SUFFIX, formatQty, lineTotal, quoteTotals, type Interval } from "@/lib/sales";
import type { ContractFormOptions } from "@/server/contracts";
import { saveContractAction } from "../actions";
import { ContractFields, type HeaderValues } from "../contract-fields";

export type EditorLine = { key: string; serviceId: string | null; description: string; quantity: number; unit: string; unitPriceCents: number; discountPercent: number | null; vatRate: number; interval: Interval };
export type EditorDeliverable = { key: string; name: string; quantity: number; period: Interval };
export type EditorTask = { key: string; id: string | null; title: string; description: string; assigneeId: string; interval: Exclude<Interval, "ONCE">; dayOfMonth: number; estimateMins: number | null; isActive: boolean };

let seq = 0;
const k = () => `n${++seq}`;
const euro = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const input = "h-8 rounded-md border border-border bg-surface px-2 text-[13px]";
const INTERVALS = Object.entries(INTERVAL_LABEL) as [Interval, string][];

function MoneyInput({ cents, onChange, label }: { cents: number; onChange: (c: number) => void; label: string }) {
  const [text, setText] = useState(euro(cents));
  const [bad, setBad] = useState(false);
  return (
    <input aria-label={label} inputMode="decimal" value={text} aria-invalid={bad || undefined}
      onChange={(e) => { setText(e.target.value); const c = parseEuroToCents(e.target.value || "0"); setBad(c === null || c < 0); if (c !== null && c >= 0) onChange(c); }}
      onBlur={() => { if (!bad) setText(euro(cents)); }} className={cn(input, "tabular w-24 text-right", bad && "border-danger")} />
  );
}
function NumInput({ value, onChange, label, min = 0, className }: { value: number; onChange: (n: number) => void; label: string; min?: number; className?: string }) {
  const [text, setText] = useState(formatQty(value));
  return (
    <input aria-label={label} inputMode="decimal" value={text}
      onChange={(e) => { setText(e.target.value); const n = Number(e.target.value.replace(/\./g, "").replace(",", ".")); if (Number.isFinite(n) && n >= min) onChange(Math.round(n * 100) / 100); }}
      onBlur={() => setText(formatQty(value))} className={cn(input, "tabular w-16 text-right", className)} />
  );
}

export function ContractEditor({ id, header, lines: l0, deliverables: d0, tasks: t0, options, editable, lockClient }: {
  id: string; header: HeaderValues; lines: EditorLine[]; deliverables: EditorDeliverable[]; tasks: EditorTask[]; options: ContractFormOptions; editable: boolean; lockClient: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [lines, setLines] = useState(l0);
  const [dels, setDels] = useState(d0);
  const [tasks, setTasks] = useState(t0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pick, setPick] = useState("");
  const totals = useMemo(() => quoteTotals(lines.map((l) => ({ ...l }))), [lines]);

  const upd = <T extends { key: string }>(set: React.Dispatch<React.SetStateAction<T[]>>) => (key: string, patch: Partial<T>) => set((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const updLine = upd(setLines), updDel = upd(setDels), updTask = upd(setTasks);

  const addService = (sid: string) => {
    const s = options.services.find((x) => x.id === sid);
    setLines((xs) => [...xs, s
      ? { key: k(), serviceId: s.id, description: s.name, quantity: 1, unit: s.unit, unitPriceCents: s.priceCents ?? 0, discountPercent: null, vatRate: s.vatRate, interval: s.interval === "ONCE" ? "MONTHLY" : s.interval }
      : { key: k(), serviceId: null, description: "", quantity: 1, unit: "stuk", unitPriceCents: 0, discountPercent: null, vatRate: 21, interval: "MONTHLY" }]);
    setPick("");
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const h = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([a, b]) => [a, String(b)]));
    const parts = {
      lines: lines.map((l) => ({ serviceId: l.serviceId, description: l.description, quantity: l.quantity, unit: l.unit, unitPriceCents: l.unitPriceCents, discountPercent: l.discountPercent, vatRate: l.vatRate, interval: l.interval })),
      deliverables: dels.map((d) => ({ name: d.name, quantity: d.quantity, period: d.period })),
      recurringTasks: tasks.map((t) => ({ id: t.id, title: t.title, description: t.description || null, assigneeId: t.assigneeId || null, interval: t.interval, dayOfMonth: t.dayOfMonth, estimateMins: t.estimateMins, isActive: t.isActive })),
    };
    start(async () => {
      const r = await saveContractAction(id, h, parts);
      setErrors(!r.ok ? r.fieldErrors ?? {} : {});
      toast(r.message, r.ok ? "success" : "error");
      if (r.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Contract bewerken" className="space-y-4">
      <fieldset disabled={!editable} className="space-y-4">
        <Card className="p-5"><ContractFields v={header} clients={options.clients} staff={options.staff} err={(n) => errors[n]} lockClient={lockClient} /></Card>

        <Card>
          <CardHeader title="Afgenomen diensten" description="Bedragen excl. btw. Terugkerende regels komen op het facturatieverzoek van de maand waarin de termijn valt." />
          <div className="overflow-x-auto px-4 pb-3">
            <table className="w-full text-[13px]" aria-label="Diensten">
              <thead className="text-left text-[12px] text-muted"><tr><th className="py-1.5 font-medium">Omschrijving</th><th className="px-2 font-medium">Aantal</th><th className="px-2 font-medium">Eenheid</th><th className="px-2 font-medium">Prijs</th><th className="px-2 font-medium">Korting %</th><th className="px-2 font-medium">Btw</th><th className="px-2 font-medium">Frequentie</th><th className="px-2 text-right font-medium">Totaal</th><th /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.key} className="border-t border-border">
                    <td className="py-1.5 pr-2"><input aria-label={`Omschrijving regel ${i + 1}`} value={l.description} onChange={(e) => updLine(l.key, { description: e.target.value })} className={cn(input, "w-full min-w-48")} /></td>
                    <td className="px-2"><NumInput label={`Aantal regel ${i + 1}`} value={l.quantity} onChange={(n) => updLine(l.key, { quantity: n })} /></td>
                    <td className="px-2"><input aria-label={`Eenheid regel ${i + 1}`} value={l.unit} onChange={(e) => updLine(l.key, { unit: e.target.value })} className={cn(input, "w-20")} /></td>
                    <td className="px-2"><MoneyInput label={`Prijs regel ${i + 1}`} cents={l.unitPriceCents} onChange={(c) => updLine(l.key, { unitPriceCents: c })} /></td>
                    <td className="px-2"><NumInput label={`Korting regel ${i + 1}`} value={l.discountPercent ?? 0} onChange={(n) => updLine(l.key, { discountPercent: Math.min(100, Math.round(n)) || null })} className="w-14" /></td>
                    <td className="px-2"><select aria-label={`Btw regel ${i + 1}`} value={l.vatRate} onChange={(e) => updLine(l.key, { vatRate: Number(e.target.value) })} className={input}>{[21, 9, 0].map((v) => <option key={v} value={v}>{v}%</option>)}</select></td>
                    <td className="px-2"><select aria-label={`Frequentie regel ${i + 1}`} value={l.interval} onChange={(e) => updLine(l.key, { interval: e.target.value as Interval })} className={input}>{INTERVALS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td className="tabular px-2 text-right">{formatCents(lineTotal(l))}{INTERVAL_SUFFIX[l.interval]}</td>
                    <td className="pl-1">{editable && <Button type="button" variant="ghost" size="sm" aria-label={`Regel ${i + 1} verwijderen`} onClick={() => setLines((xs) => xs.filter((x) => x.key !== l.key))}><Trash2 className="size-4" /></Button>}</td>
                  </tr>
                ))}
                {!lines.length && <tr><td colSpan={9} className="py-3 text-muted">Nog geen diensten. Kies er een uit de dienstenbibliotheek of voeg een vrije regel toe.</td></tr>}
              </tbody>
            </table>
            {editable && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select aria-label="Dienst toevoegen" value={pick} onChange={(e) => { setPick(e.target.value); if (e.target.value) addService(e.target.value); }} className={cn(input, "max-w-72")}>
                  <option value="">Dienst uit bibliotheek…</option>
                  {options.services.map((s) => <option key={s.id} value={s.id}>{s.category} · {s.name}</option>)}
                </select>
                <Button type="button" variant="secondary" size="sm" onClick={() => addService("")}><Plus className="size-4" />Vrije regel</Button>
              </div>
            )}
            <dl className="mt-3 grid gap-1 text-[13px] sm:grid-cols-4">
              {(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as const).filter((iv) => totals[iv].subtotal).map((iv) => (
                <div key={iv}><dt className="text-muted">{INTERVAL_LABEL[iv]}</dt><dd className="tabular font-medium">{formatCents(totals[iv].subtotal)}</dd></div>
              ))}
            </dl>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Deliverables" description="Afgesproken aantallen, bijv. 12 posts per maand." />
            <div className="space-y-2 px-4 pb-4">
              {dels.map((d, i) => (
                <div key={d.key} className="flex flex-wrap items-center gap-2">
                  <input aria-label={`Deliverable ${i + 1}`} value={d.name} onChange={(e) => updDel(d.key, { name: e.target.value })} placeholder="Bijv. Instagram-posts" className={cn(input, "min-w-40 flex-1")} />
                  <NumInput label={`Aantal deliverable ${i + 1}`} value={d.quantity} min={1} onChange={(n) => updDel(d.key, { quantity: Math.max(1, Math.round(n)) })} />
                  <select aria-label={`Periode deliverable ${i + 1}`} value={d.period} onChange={(e) => updDel(d.key, { period: e.target.value as Interval })} className={input}>
                    {INTERVALS.map(([v, t]) => <option key={v} value={v}>{v === "ONCE" ? "Totaal" : t}</option>)}
                  </select>
                  {editable && <Button type="button" variant="ghost" size="sm" aria-label={`Deliverable ${i + 1} verwijderen`} onClick={() => setDels((xs) => xs.filter((x) => x.key !== d.key))}><Trash2 className="size-4" /></Button>}
                </div>
              ))}
              {editable && <Button type="button" variant="secondary" size="sm" onClick={() => setDels((xs) => [...xs, { key: k(), name: "", quantity: 1, period: "MONTHLY" }])}><Plus className="size-4" />Deliverable</Button>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Terugkerend werk" description="Wordt per periode automatisch als taak aangemaakt (één keer per periode)." />
            <div className="space-y-3 px-4 pb-4">
              {tasks.map((t, i) => (
                <div key={t.key} className="rounded-md border border-border p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label={`Terugkerend werk ${i + 1}`} value={t.title} onChange={(e) => updTask(t.key, { title: e.target.value })} placeholder="Bijv. Maandrapportage" className={cn(input, "min-w-40 flex-1")} />
                    {editable && <Button type="button" variant="ghost" size="sm" aria-label={`Terugkerend werk ${i + 1} verwijderen`} onClick={() => setTasks((xs) => xs.filter((x) => x.key !== t.key))}><Trash2 className="size-4" /></Button>}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                    <select aria-label={`Frequentie werk ${i + 1}`} value={t.interval} onChange={(e) => updTask(t.key, { interval: e.target.value as EditorTask["interval"] })} className={input}>
                      {INTERVALS.filter(([v]) => v !== "ONCE").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <label className="flex items-center gap-1">deadline dag <NumInput label={`Deadline dag werk ${i + 1}`} value={t.dayOfMonth} min={1} onChange={(n) => updTask(t.key, { dayOfMonth: Math.min(31, Math.max(1, Math.round(n))) })} className="w-12" /></label>
                    <select aria-label={`Uitvoerder werk ${i + 1}`} value={t.assigneeId} onChange={(e) => updTask(t.key, { assigneeId: e.target.value })} className={input}>
                      <option value="">Verantwoordelijke contract</option>
                      {options.staff.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <label className="flex items-center gap-1">schatting (min) <NumInput label={`Schatting werk ${i + 1}`} value={t.estimateMins ?? 0} onChange={(n) => updTask(t.key, { estimateMins: Math.round(n) || null })} className="w-14" /></label>
                    <label className="flex items-center gap-1"><input type="checkbox" checked={t.isActive} onChange={(e) => updTask(t.key, { isActive: e.target.checked })} className="size-4 accent-[var(--accent)]" />actief</label>
                  </div>
                </div>
              ))}
              {editable && <Button type="button" variant="secondary" size="sm" onClick={() => setTasks((xs) => [...xs, { key: k(), id: null, title: "", description: "", assigneeId: "", interval: "MONTHLY", dayOfMonth: 25, estimateMins: null, isActive: true }])}><Plus className="size-4" />Terugkerend werk</Button>}
            </div>
          </Card>
        </div>
      </fieldset>
      {errors.parts && <p role="alert" className="text-[13px] text-danger">{errors.parts}</p>}
      {editable && <div className="flex justify-end"><Button type="submit" loading={pending}>Contract opslaan</Button></div>}
    </form>
  );
}
