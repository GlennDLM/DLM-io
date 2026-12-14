"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { MAINTENANCE, PLATFORMS, WEBSITE_STATUS, WEBSITE_STATUS_KEYS, type MaintenanceKey, type WebsiteStatusKey } from "@/lib/websites";
import { createWebsiteAction, updateWebsiteAction } from "./actions";

type Opt = { id: string; name: string };
export type WebsiteFormOptions = { clients: Opt[]; projects: (Opt & { clientId: string | null })[]; staff: Opt[]; usedPlatforms: string[] };
export type WebsiteValues = {
  id?: string; clientId: string; url: string; label: string | null; status: WebsiteStatusKey; platform: string | null; stagingUrl: string | null;
  projectId: string | null; leadId: string | null; launchedAt: string | null; notes: string | null; tags: string[];
  maintenance: MaintenanceKey; maintenanceAssigneeId: string | null; nextMaintenanceAt: string | null; inPortfolio: boolean; portfolioText: string | null;
};

const empty = (clientId = ""): WebsiteValues => ({
  clientId, url: "", label: null, status: "PLANNED", platform: "WordPress", stagingUrl: null, projectId: null, leadId: null, launchedAt: null, notes: null, tags: [],
  maintenance: "NONE", maintenanceAssigneeId: null, nextMaintenanceAt: null, inPortfolio: false, portfolioText: null,
});

export function WebsiteForm({ options, initial, onDone, onCancel }: { options: WebsiteFormOptions; initial: WebsiteValues; onDone: (id: string) => void; onCancel: () => void }) {
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const set = <K extends keyof WebsiteValues>(k: K, val: WebsiteValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const projects = useMemo(() => options.projects.filter((p) => p.clientId === v.clientId), [options.projects, v.clientId]);
  const platforms = [...new Set([...PLATFORMS, ...options.usedPlatforms, ...(v.platform ? [v.platform] : [])])];
  const staff = [{ value: "", label: "Niemand" }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))];
  const editing = !!initial.id;

  return (
    <form className="grid gap-4 sm:grid-cols-2" aria-label={editing ? "Website bewerken" : "Nieuwe website"} noValidate onSubmit={async (e) => {
      e.preventDefault();
      setPending(true);
      const input = { ...v, tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) };
      const res = editing ? await updateWebsiteAction(initial.id!, input) : await createWebsiteAction(input);
      setPending(false);
      setErrors(res.ok ? {} : res.fieldErrors ?? {});
      toast(res.message, res.ok ? "success" : "error");
      if (res.ok) onDone(editing ? initial.id! : (res as { data?: { id: string } }).data!.id);
    }}>
      <SelectField label="Klant" required value={v.clientId} disabled={editing} onChange={(e) => { set("clientId", e.target.value); set("projectId", null); }} error={errors.clientId}
        options={[{ value: "", label: "Kies een klant" }, ...options.clients.map((c) => ({ value: c.id, label: c.name })), ...(editing && !options.clients.some((c) => c.id === v.clientId) ? [{ value: v.clientId, label: "Huidige klant" }] : [])]} />
      <TextField label="Website" required value={v.url} placeholder="voorbeeld.nl" onChange={(e) => set("url", e.target.value)} error={errors.url} />
      <TextField label="Omschrijving (optioneel)" value={v.label ?? ""} placeholder="Bijv. Webshop of Hoofdwebsite" onChange={(e) => set("label", e.target.value)} />
      <SelectField label="Status" value={v.status} onChange={(e) => set("status", e.target.value as WebsiteStatusKey)} hint={WEBSITE_STATUS[v.status].description}
        options={WEBSITE_STATUS_KEYS.map((k) => ({ value: k, label: WEBSITE_STATUS[k].label }))} />
      <SelectField label="Platform" value={v.platform ?? ""} onChange={(e) => set("platform", e.target.value || null)} options={[{ value: "", label: "Onbekend" }, ...platforms.map((p) => ({ value: p, label: p }))]} />
      <TextField label="Stagingomgeving (optioneel)" value={v.stagingUrl ?? ""} placeholder="staging.voorbeeld.nl" onChange={(e) => set("stagingUrl", e.target.value)} error={errors.stagingUrl}
        hint="Alleen het adres. Inloggegevens horen in de wachtwoordmanager, niet hier." />
      <SelectField label="Project (optioneel)" value={v.projectId ?? ""} onChange={(e) => set("projectId", e.target.value || null)} disabled={!projects.length}
        options={[{ value: "", label: projects.length ? "Geen project" : "Geen projecten bij deze klant" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} error={errors.projectId} />
      <SelectField label="Verantwoordelijk" value={v.leadId ?? ""} onChange={(e) => set("leadId", e.target.value || null)} options={staff} />
      <TextField type="date" label="Live sinds" value={v.launchedAt ?? ""} onChange={(e) => set("launchedAt", e.target.value || null)} hint="Wordt vandaag als je de status op Live zet en dit leeg is." />
      <TextField label="Labels (optioneel)" value={tags} placeholder="webshop, meertalig" onChange={(e) => setTags(e.target.value)} hint="Gescheiden door komma's." />

      <fieldset className="grid gap-4 rounded-lg border border-border p-4 sm:col-span-2 sm:grid-cols-3">
        <legend className="px-1 text-[13px] font-medium">Onderhoud</legend>
        <SelectField label="Frequentie" value={v.maintenance} onChange={(e) => set("maintenance", e.target.value as MaintenanceKey)}
          options={(Object.keys(MAINTENANCE) as MaintenanceKey[]).map((k) => ({ value: k, label: MAINTENANCE[k] }))} />
        <SelectField label="Uitgevoerd door" value={v.maintenanceAssigneeId ?? ""} onChange={(e) => set("maintenanceAssigneeId", e.target.value || null)} disabled={v.maintenance === "NONE"} options={staff} />
        <TextField type="date" label="Volgende beurt" value={v.nextMaintenanceAt ?? ""} disabled={v.maintenance === "NONE"} onChange={(e) => set("nextMaintenanceAt", e.target.value || null)}
          hint="Leeg = automatisch berekend." />
      </fieldset>

      <div className="space-y-3 sm:col-span-2">
        <Checkbox label="Tonen in het portfolio" checked={v.inPortfolio} onChange={(e) => set("inPortfolio", e.target.checked)} />
        {v.inPortfolio && <TextAreaField label="Portfoliotekst" rows={2} value={v.portfolioText ?? ""} onChange={(e) => set("portfolioText", e.target.value)} placeholder="Korte beschrijving van het project en het resultaat." />}
        <TextAreaField label="Notities (optioneel)" rows={3} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value)} hint="Technische aantekeningen. Geen wachtwoorden." />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Annuleren</Button>
        <Button type="submit" loading={pending}>{editing ? "Opslaan" : "Website toevoegen"}</Button>
      </div>
    </form>
  );
}

export function NewWebsiteButton({ options, defaultClientId, openInitially }: { options: WebsiteFormOptions; defaultClientId?: string; openInitially?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!openInitially);
  const clientId = defaultClientId && options.clients.some((c) => c.id === defaultClientId) ? defaultClientId : "";
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Nieuwe website</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nieuwe website" description="Een nieuw websiteproject of een bestaande website van een klant." size="lg">
        {open && <WebsiteForm options={options} initial={empty(clientId)} onCancel={() => setOpen(false)} onDone={(id) => { setOpen(false); router.push(`/werkplekken/webdesign/${id}`); }} />}
      </Modal>
    </>
  );
}
