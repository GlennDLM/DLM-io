"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { REPORT_TYPES, periodLabel } from "@/lib/reports";
import { createReportAction } from "../actions";

type Opt = { id: string; name: string };
type Options = { clients: Opt[]; projects: (Opt & { clientId: string | null })[]; staff: Opt[]; templates: (Opt & { type: string; description: string | null })[] };
type Quick = { key: "MONTHLY" | "QUARTERLY" | "YEARLY"; start: string; end: string };
const QUICK_LABEL = { MONTHLY: "Vorige maand", QUARTERLY: "Vorig kwartaal", YEARLY: "Vorig jaar" };

export function NewReportForm({ options, quick, me, defaultClientId }: { options: Options; quick: Quick[]; me: string; defaultClientId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [clientId, setClientId] = useState(options.clients.some((c) => c.id === defaultClientId) ? defaultClientId : "");
  const [templateId, setTemplateId] = useState(options.templates[0]?.id ?? "");
  const tpl = options.templates.find((t) => t.id === templateId);
  const [type, setType] = useState(tpl?.type ?? "marketing");
  const [start, setStart] = useState(quick[0].start);
  const [end, setEnd] = useState(quick[0].end);
  const [title, setTitle] = useState("");
  const [touchedTitle, setTouchedTitle] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const projects = useMemo(() => options.projects.filter((p) => p.clientId === clientId), [options.projects, clientId]);
  const clientName = options.clients.find((c) => c.id === clientId)?.name;
  const suggested = start && end && end >= start ? `${REPORT_TYPES[type as keyof typeof REPORT_TYPES] ?? "Rapportage"} ${clientName ? `${clientName} ` : ""}${periodLabel(start, end)}` : "";
  const shownTitle = touchedTitle ? title : suggested;

  return (
    <form className="grid gap-4 sm:grid-cols-2" aria-label="Nieuwe rapportage" onSubmit={async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      setPending(true);
      const res = await createReportAction({
        title: shownTitle, type, clientId, templateId: templateId || null, projectId: fd.get("projectId") || null,
        periodStart: start, periodEnd: end, ownerId: fd.get("ownerId") || null, reviewerId: fd.get("reviewerId") || null, dueDate: fd.get("dueDate") || null,
      });
      setPending(false);
      setErrors(res.ok ? {} : res.fieldErrors ?? {});
      if (!res.ok) { toast(res.message, "error"); return; }
      toast(res.message, "success");
      router.push(`/rapportages/${res.data!.id}`);
    }}>
      <SelectField label="Klant" required value={clientId} onChange={(e) => setClientId(e.target.value)} error={errors.clientId}
        options={[{ value: "", label: "Kies een klant" }, ...options.clients.map((c) => ({ value: c.id, label: c.name }))]} />
      <SelectField name="projectId" label="Project (optioneel)" disabled={!projects.length}
        options={[{ value: "", label: projects.length ? "Geen project" : "Geen lopende projecten" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
      <SelectField label="Sjabloon" value={templateId} onChange={(e) => { setTemplateId(e.target.value); const t = options.templates.find((x) => x.id === e.target.value); if (t) setType(t.type); }}
        hint={tpl?.description ?? "Begint met alleen een voorblad."}
        options={[...options.templates.map((t) => ({ value: t.id, label: t.name })), { value: "", label: "Leeg (alleen voorblad)" }]} />
      <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)} options={Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }))} />
      <div className="sm:col-span-2">
        <p className="mb-1.5 text-[13px] font-medium">Periode</p>
        <div className="mb-2 flex flex-wrap gap-2">
          {quick.map((q) => (
            <Button key={q.key} type="button" size="sm" variant={start === q.start && end === q.end ? "primary" : "secondary"} onClick={() => { setStart(q.start); setEnd(q.end); }}>
              {QUICK_LABEL[q.key]} <span className="opacity-70">({periodLabel(q.start, q.end)})</span>
            </Button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField type="date" label="Vanaf" required value={start} onChange={(e) => setStart(e.target.value)} error={errors.periodStart} />
          <TextField type="date" label="Tot en met" required value={end} onChange={(e) => setEnd(e.target.value)} error={errors.periodEnd} />
        </div>
      </div>
      <TextField label="Titel" required value={shownTitle} onChange={(e) => { setTouchedTitle(true); setTitle(e.target.value); }} error={errors.title} containerClassName="sm:col-span-2" />
      <SelectField name="ownerId" label="Verantwoordelijk" defaultValue={me} options={[{ value: "", label: "Niemand" }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))]} />
      <SelectField name="reviewerId" label="Controleert" defaultValue="" options={[{ value: "", label: "Niemand" }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))]} />
      <TextField name="dueDate" type="date" label="Deadline (optioneel)" />
      <div className="flex items-end justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>Annuleren</Button>
        <Button type="submit" loading={pending}>Rapportage aanmaken</Button>
      </div>
    </form>
  );
}
