"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  COMMON_PROVIDERS, HOSTING_KIND, HOSTING_KIND_KEYS, HOSTING_STATUS, HOSTING_STATUS_KEYS, INTERVAL, INTERVAL_KEYS,
  type HostingKindKey, type HostingStatusKey, type IntervalKey,
} from "@/lib/hosting";
import { createAssetAction, updateAssetAction } from "./actions";

type Opt = { id: string; name: string };
export type AssetFormOptions = {
  clients: Opt[]; staff: Opt[]; finance: boolean; providers: string[];
  websites: { id: string; domain: string; clientId: string }[];
  parents: { id: string; title: string; kind: HostingKindKey; clientId: string | null }[];
};
export type AssetValues = {
  id?: string; kind: HostingKindKey; name: string; status: HostingStatusKey; clientId: string | null; websiteId: string | null; parentId: string | null;
  provider: string | null; plan: string | null; startDate: string | null; renewalDate: string | null; interval: IntervalKey; autoRenew: boolean;
  autoInvoice: boolean; reminderDays: number; costCents: number | null; priceCents: number | null; assigneeId: string | null; notes: string | null; checkEnabled: boolean;
};

export const emptyAsset = (p: Partial<AssetValues> = {}): AssetValues => ({
  kind: "DOMAIN", name: "", status: "ACTIVE", clientId: null, websiteId: null, parentId: null, provider: null, plan: null, startDate: null, renewalDate: null,
  interval: "YEARLY", autoRenew: true, autoInvoice: false, reminderDays: 30, costCents: null, priceCents: null, assigneeId: null, notes: null, checkEnabled: true, ...p,
});
const centsToInput = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));

export function AssetForm({ options, initial, onDone, onCancel }: { options: AssetFormOptions; initial: AssetValues; onDone: (id: string) => void; onCancel: () => void }) {
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [cost, setCost] = useState(centsToInput(initial.costCents));
  const [price, setPrice] = useState(centsToInput(initial.priceCents));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const set = <K extends keyof AssetValues>(k: K, val: AssetValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const editing = !!initial.id;
  const websites = useMemo(() => options.websites.filter((w) => w.clientId === v.clientId), [options.websites, v.clientId]);
  const parents = useMemo(() => options.parents.filter((p) => p.id !== initial.id && (p.clientId === null || p.clientId === v.clientId)), [options.parents, v.clientId, initial.id]);
  const providers = [...new Set([...options.providers, ...COMMON_PROVIDERS])].sort((a, b) => a.localeCompare(b));
  const once = v.interval === "ONCE";
  const per = once ? "" : ` (${INTERVAL[v.interval].label.toLowerCase()})`;

  return (
    <form className="grid gap-4 sm:grid-cols-2" aria-label={editing ? "Bewerken" : "Toevoegen"} noValidate onSubmit={async (e) => {
      e.preventDefault();
      setPending(true);
      const input = { ...v, cost: options.finance ? cost : null, price, costCents: undefined, priceCents: undefined };
      const res = editing ? await updateAssetAction(initial.id!, input) : await createAssetAction(input);
      setPending(false);
      setErrors(res.ok ? {} : res.fieldErrors ?? {});
      toast(res.message, res.ok ? "success" : "error");
      if (res.ok) onDone(editing ? initial.id! : (res as { data?: { id: string } }).data!.id);
    }}>
      <SelectField label="Soort" value={v.kind} onChange={(e) => { const k = e.target.value as HostingKindKey; setV((x) => ({ ...x, kind: k, checkEnabled: k === "DOMAIN" })); }}
        options={HOSTING_KIND_KEYS.map((k) => ({ value: k, label: HOSTING_KIND[k].label }))} />
      <TextField label={v.kind === "DOMAIN" ? "Domeinnaam" : "Naam"} required value={v.name} placeholder={HOSTING_KIND[v.kind].placeholder} onChange={(e) => set("name", e.target.value)} error={errors.name} />
      <SelectField label="Klant" value={v.clientId ?? ""} onChange={(e) => { const c = e.target.value || null; setV((x) => ({ ...x, clientId: c, websiteId: null, parentId: null, autoInvoice: c ? x.autoInvoice : false })); }}
        options={[{ value: "", label: "Intern (geen klant)" }, ...options.clients.map((c) => ({ value: c.id, label: c.name }))]} error={errors.clientId} />
      <SelectField label="Status" value={v.status} onChange={(e) => set("status", e.target.value as HostingStatusKey)} hint={HOSTING_STATUS[v.status].description}
        options={HOSTING_STATUS_KEYS.map((k) => ({ value: k, label: HOSTING_STATUS[k].label }))} />
      <SelectField label="Website (optioneel)" value={v.websiteId ?? ""} disabled={!websites.length} onChange={(e) => set("websiteId", e.target.value || null)} error={errors.websiteId}
        options={[{ value: "", label: websites.length ? "Geen" : v.clientId ? "Geen websites bij deze klant" : "Kies eerst een klant" }, ...websites.map((w) => ({ value: w.id, label: w.domain }))]} />
      <SelectField label={v.kind === "DOMAIN" ? "Gehost op (optioneel)" : "Hoort bij (optioneel)"} value={v.parentId ?? ""} disabled={!parents.length} onChange={(e) => set("parentId", e.target.value || null)} error={errors.parentId}
        options={[{ value: "", label: "Geen" }, ...parents.map((p) => ({ value: p.id, label: p.title }))]} />
      <div>
        <TextField label="Leverancier" value={v.provider ?? ""} list="hosting-providers" placeholder="Bijv. TransIP" onChange={(e) => set("provider", e.target.value || null)} />
        <datalist id="hosting-providers">{providers.map((p) => <option key={p} value={p} />)}</datalist>
      </div>
      <TextField label="Pakket of product (optioneel)" value={v.plan ?? ""} onChange={(e) => set("plan", e.target.value || null)} />

      <fieldset className="grid gap-4 rounded-lg border border-border p-4 sm:col-span-2 sm:grid-cols-2">
        <legend className="px-1 text-[13px] font-medium">Looptijd en verlenging</legend>
        <SelectField label="Periode" value={v.interval} onChange={(e) => { const i = e.target.value as IntervalKey; setV((x) => ({ ...x, interval: i, autoRenew: i !== "ONCE" && x.autoRenew, autoInvoice: i !== "ONCE" && x.autoInvoice })); }}
          options={INTERVAL_KEYS.map((k) => ({ value: k, label: INTERVAL[k].label }))} />
        <TextField type="date" label="Startdatum (optioneel)" value={v.startDate ?? ""} onChange={(e) => set("startDate", e.target.value || null)} />
        <TextField type="date" label={once ? "Einddatum (optioneel)" : "Verlengdatum"} required={!once} value={v.renewalDate ?? ""} onChange={(e) => set("renewalDate", e.target.value || null)} error={errors.renewalDate}
          hint={once ? undefined : "Datum waarop de volgende periode ingaat of het abonnement afloopt."} />
        <TextField type="number" min={0} max={365} label="Herinnering (dagen vooraf)" value={String(v.reminderDays)} disabled={once} onChange={(e) => set("reminderDays", Number(e.target.value || 0))} error={errors.reminderDays}
          hint="Dan komt er een taak bij de verantwoordelijke." />
        <div className="sm:col-span-2">
          <Checkbox label="Wordt automatisch verlengd" checked={v.autoRenew} disabled={once} onChange={(e) => set("autoRenew", e.target.checked)} />
          <p className="mt-1 text-xs text-muted">Na de verlengdatum schuift de datum automatisch een periode op. Zonder vinkje blijft hij staan tot iemand de verlenging vastlegt of opzegt.</p>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 rounded-lg border border-border p-4 sm:col-span-2 sm:grid-cols-2">
        <legend className="px-1 text-[13px] font-medium">Bedragen (excl. btw)</legend>
        <TextField label={`Verkoopprijs${per}`} inputMode="decimal" placeholder="0,00" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} hint="Wat de klant betaalt." />
        {options.finance
          ? <TextField label={`Inkoopprijs${per}`} inputMode="decimal" placeholder="0,00" value={cost} onChange={(e) => setCost(e.target.value)} error={errors.cost} hint="Wat wij betalen. Alleen zichtbaar met recht op financiën." />
          : <p className="self-end text-xs text-muted">Inkoopprijs en marge zijn alleen zichtbaar met recht op financiën.</p>}
        <div className="sm:col-span-2">
          <Checkbox label="Facturatieverzoek maken bij elke verlenging" checked={v.autoInvoice} disabled={!v.clientId || once} onChange={(e) => set("autoInvoice", e.target.checked)} />
          <p className="mt-1 text-xs text-muted">{errors.autoInvoice ? <span className="text-danger">{errors.autoInvoice}. </span> : null}Zet dit niet aan als de klant hiervoor al via een contract wordt gefactureerd.</p>
        </div>
      </fieldset>

      <SelectField label="Verantwoordelijk" value={v.assigneeId ?? ""} onChange={(e) => set("assigneeId", e.target.value || null)}
        options={[{ value: "", label: "Niemand" }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))]} />
      {v.kind === "DOMAIN" ? (
        <div className="self-end pb-1">
          <Checkbox label="Dagelijks SSL en bereikbaarheid controleren" checked={v.checkEnabled} onChange={(e) => set("checkEnabled", e.target.checked)} />
        </div>
      ) : <div />}
      <TextAreaField label="Notities (optioneel)" rows={3} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} containerClassName="sm:col-span-2"
        hint="Bijv. DNS-instellingen of afspraken. Geen wachtwoorden of inloggegevens: die horen in de wachtwoordmanager." />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Annuleren</Button>
        <Button type="submit" loading={pending}>{editing ? "Opslaan" : "Toevoegen"}</Button>
      </div>
    </form>
  );
}

export function NewAssetButton({ options, defaults, openInitially, label = "Toevoegen", size = "sm", variant = "primary" }: {
  options: AssetFormOptions; defaults?: Partial<AssetValues>; openInitially?: boolean; label?: string; size?: "sm" | "md"; variant?: "primary" | "secondary" | "ghost";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!!openInitially);
  const clientId = defaults?.clientId && options.clients.some((c) => c.id === defaults.clientId) ? defaults.clientId : null;
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}><Plus className="size-4" />{label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Hosting, domein of licentie toevoegen" size="lg">
        {open && <AssetForm options={options} initial={emptyAsset({ ...defaults, clientId })} onCancel={() => setOpen(false)} onDone={(id) => { setOpen(false); router.push(`/werkplekken/hosting/${id}`); }} />}
      </Modal>
    </>
  );
}
