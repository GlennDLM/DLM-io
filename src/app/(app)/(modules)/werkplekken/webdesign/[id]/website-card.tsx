"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, ListPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { BRIEFING_FIELDS, MAINTENANCE, PAGE_STATUS, PAGE_STATUS_KEYS, WEBSITE_STATUS, sitemapProgress, type PageStatusKey } from "@/lib/websites";
import type { WebsiteDetail } from "@/server/websites";
import { ProgressBar } from "../../../projecten/project-ui";
import { WebsiteForm, type WebsiteFormOptions } from "../website-form";
import { MaintenanceCell, nlDate } from "../webdesign-ui";
import {
  addPageAction, deletePageAction, deleteWebsiteAction, finishPortfolioImageAction, importSitemapAction, movePageAction, recordMaintenanceAction,
  saveBriefingAction, setPageStatusAction, startPortfolioImageAction, updatePageAction,
} from "../actions";

type Page = WebsiteDetail["pageList"][number];

export function WebsiteCard({ w, options, checklist, today, hosting }: { w: WebsiteDetail; options: WebsiteFormOptions; checklist: string[]; today: string; hosting?: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const overview = (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardHeader title="Gegevens" actions={w.can.edit ? <Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-3.5" />Bewerken</Button> : undefined} />
        <dl className="divide-y divide-border px-5 pb-3 text-[13.5px]">
          <Row label="Status"><Badge tone={WEBSITE_STATUS[w.status].tone}>{WEBSITE_STATUS[w.status].label}</Badge></Row>
          <Row label="Website"><a href={w.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">{w.url.replace(/^https?:\/\//, "")}<ExternalLink className="size-3" /></a></Row>
          <Row label="Staging">{w.stagingUrl ? <a href={w.stagingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">{w.stagingUrl.replace(/^https?:\/\//, "")}<ExternalLink className="size-3" /></a> : null}</Row>
          <Row label="Klant"><Link href={`/klanten/${w.client.id}`} className="text-accent hover:underline">{w.client.name}</Link></Row>
          <Row label="Project">{w.project ? <Link href={`/projecten/${w.project.id}`} className="text-accent hover:underline">{w.project.name}</Link> : null}</Row>
          <Row label="Platform">{w.platform}</Row>
          <Row label="Verantwoordelijk">{w.lead?.name}</Row>
          <Row label="Live sinds">{w.launchedAt ? formatDateLong(w.launchedAt) : null}</Row>
          <Row label="Onderhoud">{w.maintenance === "NONE" ? "Geen onderhoud" : <>{MAINTENANCE[w.maintenance]}{w.maintenanceAssignee ? ` · ${w.maintenanceAssignee.name}` : ""} · volgende <MaintenanceCell r={w} /></>}</Row>
          <Row label="Labels">{w.tags.length ? <span className="flex flex-wrap gap-1">{w.tags.map((t) => <Badge key={t}>{t}</Badge>)}</span> : null}</Row>
          <Row label="Notities">{w.notes ? <span className="whitespace-pre-line">{w.notes}</span> : null}</Row>
        </dl>
        {w.can.delete && <div className="border-t border-border px-5 py-3"><Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}><Trash2 className="size-3.5" />Website verwijderen</Button></div>}
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader title="Ontwikkeling" />
          <div className="px-5 pb-5 text-[13px]">
            {w.progress === null ? <p className="text-muted">Nog geen sitemap. Voeg pagina&apos;s toe op het tabblad Sitemap om de voortgang te volgen.</p> : (
              <>
                <div className="mb-1 flex justify-between text-muted"><span>{w.pagesDone} van {w.pages} pagina&apos;s klaar</span><span className="tabular">{w.progress}%</span></div>
                <ProgressBar value={w.progress} label="Ontwikkelvoortgang" tone={w.progress === 100 ? "success" : "accent"} />
              </>
            )}
            <p className="mt-3 text-muted">Briefing: {w.briefing?.finalizedAt ? `definitief (${formatDateLong(w.briefing.finalizedAt)})` : w.briefing ? "concept" : "nog niet gestart"}</p>
          </div>
        </Card>
        {hosting}
        <PortfolioCard w={w} />
      </div>
    </div>
  );

  return (
    <>
      <Tabs className="[&>[role=tablist]]:mb-5" items={[
        { key: "overzicht", label: "Overzicht", content: overview },
        { key: "briefing", label: "Briefing", content: <BriefingPanel w={w} /> },
        { key: "sitemap", label: "Sitemap", count: w.pages || undefined, content: <SitemapPanel w={w} staff={options.staff} /> },
        { key: "onderhoud", label: "Onderhoud", count: w.runs.length || undefined, content: <MaintenancePanel w={w} checklist={checklist} today={today} /> },
        { key: "historie", label: "Historie", content: (
          <Card><CardHeader title="Historie" />
            <ol className="px-5 pb-4" aria-label="Historie">
              {w.events.map((e) => (
                <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
                  <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border" />
                  <p className="text-[13px]">{e.summary}</p><p className="text-xs text-muted">{e.by} · {formatDateTime(e.at)}</p>
                </li>
              ))}
              {w.events.length === 0 && <li className="text-sm text-muted">Nog geen gebeurtenissen.</li>}
            </ol>
          </Card>
        ) },
      ]} />
      <Modal open={editing} onClose={() => setEditing(false)} title="Website bewerken" size="lg">
        {editing && <WebsiteForm options={options} initial={{
          id: w.id, clientId: w.clientId, url: w.url, label: w.label, status: w.status, platform: w.platform, stagingUrl: w.stagingUrl, projectId: w.projectId,
          leadId: w.leadId, launchedAt: w.launchedAt, notes: w.notes, tags: w.tags, maintenance: w.maintenance, maintenanceAssigneeId: w.maintenanceAssigneeId,
          nextMaintenanceAt: w.nextMaintenanceAt, inPortfolio: w.inPortfolio, portfolioText: w.portfolioText,
        }} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); router.refresh(); }} />}
      </Modal>
      <ConfirmDialog open={confirmDelete} title="Website verwijderen?" confirmLabel="Verwijderen"
        description="De website verdwijnt van de klantkaart en uit de werkplek. Briefing, sitemap en onderhoudshistorie blijven bewaard en zijn te herstellen via de prullenbak."
        onCancel={() => setConfirmDelete(false)} onConfirm={async () => { const res = await deleteWebsiteAction(w.id); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.push("/werkplekken/webdesign"); }} />
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children ?? <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

function PortfolioCard({ w }: { w: WebsiteDetail }) {
  const router = useRouter();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const s = await startPortfolioImageAction(w.id, { name: file.name, size: file.size, type: file.type });
      if (!s.ok || !s.data) { toast(s.message, "error"); return; }
      const put = await fetch(s.data.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) { toast("Uploaden mislukt.", "error"); return; }
      const f = await finishPortfolioImageAction(s.data.fileId);
      toast(f.message, f.ok ? "success" : "error");
      if (f.ok) router.refresh();
    } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardHeader title="Portfolio" description={w.inPortfolio ? "Staat in het portfolio." : "Staat niet in het portfolio (aan te zetten via Bewerken)."} />
      <div className="space-y-3 px-5 pb-5">
        {w.portfolioImage
          ? // eslint-disable-next-line @next/next/no-img-element
            <img src={w.portfolioImage} alt={`Schermafbeelding van ${w.domain}`} className="aspect-[16/10] w-full rounded-lg border border-border object-cover object-top" />
          : <div className="flex aspect-[16/10] items-center justify-center rounded-lg border border-dashed border-border text-xs text-subtle">Geen afbeelding</div>}
        {w.portfolioText && <p className="text-[13px] text-muted">{w.portfolioText}</p>}
        {w.can.edit && (w.can.upload ? (
          <>
            <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Portfolioafbeelding kiezen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
            <Button size="sm" variant="secondary" loading={busy} onClick={() => ref.current?.click()}><ImagePlus className="size-3.5" />{w.portfolioImage ? "Andere afbeelding" : "Afbeelding uploaden"}</Button>
          </>
        ) : <p className="text-xs text-muted">Afbeeldingen uploaden kan zodra de bestandsopslag (S3/R2) is ingesteld.</p>)}
      </div>
    </Card>
  );
}

function BriefingPanel({ w }: { w: WebsiteDetail }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<"save" | "final" | "open" | null>(null);
  const final = !!w.briefing?.finalizedAt;
  const ro = !w.can.edit || final;
  const formRef = useRef<HTMLFormElement>(null);
  const submit = async (finalize: boolean, key: "save" | "final" | "open") => {
    const fd = new FormData(formRef.current!);
    setPending(key);
    const res = await saveBriefingAction(w.id, { ...Object.fromEntries(BRIEFING_FIELDS.map((f) => [f.key, String(fd.get(f.key) ?? w.briefing?.[f.key] ?? "")])), finalize });
    setPending(null);
    toast(res.message, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
  };
  return (
    <Card>
      <CardHeader title="Websitebriefing" description={final ? `Definitief sinds ${formatDateLong(w.briefing!.finalizedAt!)}. Zet hem weer open om iets te wijzigen.` : "Wensen en uitgangspunten van de klant. Maak hem definitief als de klant akkoord is."}
        actions={final ? <Badge tone="success">Definitief</Badge> : w.briefing ? <Badge>Concept</Badge> : undefined} />
      <form ref={formRef} className="grid gap-4 px-5 pb-5 md:grid-cols-2" aria-label="Briefing" onSubmit={(e) => { e.preventDefault(); void submit(false, "save"); }}>
        {BRIEFING_FIELDS.map((f) => (
          <TextAreaField key={f.key + (w.briefing?.updatedAt ?? "")} name={f.key} label={f.label} hint={f.hint} rows={4} defaultValue={w.briefing?.[f.key] ?? ""} disabled={ro}
            containerClassName={f.key === "other" ? "md:col-span-2" : undefined} />
        ))}
        {w.can.edit && (
          <div className="flex flex-wrap justify-end gap-2 md:col-span-2">
            {final ? <Button type="button" variant="secondary" loading={pending === "open"} onClick={() => submit(false, "open")}>Weer openzetten</Button> : (
              <>
                <Button type="submit" variant="secondary" loading={pending === "save"}>Opslaan</Button>
                <Button type="button" loading={pending === "final"} onClick={() => submit(true, "final")}>Opslaan en definitief maken</Button>
              </>
            )}
          </div>
        )}
      </form>
    </Card>
  );
}

/** Pagina's in boomvolgorde met diepte. */
function tree(pages: Page[]) {
  const kids = new Map<string | null, Page[]>();
  for (const p of pages) kids.set(p.parentId, [...(kids.get(p.parentId) ?? []), p]);
  const out: (Page & { depth: number; first: boolean; last: boolean })[] = [];
  const walk = (parent: string | null, depth: number) => {
    const list = kids.get(parent) ?? [];
    list.forEach((p, i) => { out.push({ ...p, depth, first: i === 0, last: i === list.length - 1 }); walk(p.id, depth + 1); });
  };
  walk(null, 0);
  return out;
}

function SitemapPanel({ w, staff }: { w: WebsiteDetail; staff: { id: string; name: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<Page | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [removing, setRemoving] = useState<Page | null>(null);
  const rows = useMemo(() => tree(w.pageList), [w.pageList]);
  const progress = sitemapProgress(w.pageList);
  const run = async (fn: () => Promise<{ ok: boolean; message: string }>, quiet = false) => {
    const res = await fn();
    if (!res.ok || (!quiet && res.message)) toast(res.message, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
    return res.ok;
  };
  const counts = PAGE_STATUS_KEYS.map((k) => [k, w.pageList.filter((p) => p.status === k).length] as const).filter(([, n]) => n);

  return (
    <Card>
      <CardHeader title="Sitemap en ontwikkelstatus" description="Alle pagina's van de website met hun status. De voortgang volgt uit de status per pagina."
        actions={w.can.edit ? <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setImporting(true)}><ListPlus className="size-3.5" />Lijst plakken</Button>
          <Button size="sm" onClick={() => setEditing("new")}><Plus className="size-3.5" />Pagina</Button>
        </div> : undefined} />
      {progress !== null && (
        <div className="px-5 pb-4 pt-3">
          <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span className="flex flex-wrap gap-1.5">{counts.map(([k, n]) => <Badge key={k} tone={PAGE_STATUS[k].tone}>{PAGE_STATUS[k].label}: {n}</Badge>)}</span>
            <span className="tabular">{progress}%</span>
          </div>
          <ProgressBar value={progress} label="Voortgang sitemap" tone={progress === 100 ? "success" : "accent"} />
        </div>
      )}
      {rows.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen pagina&apos;s. Voeg ze één voor één toe of plak een lijst.</p> : (
        <ul className="divide-y divide-border border-t border-border" aria-label="Sitemap">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-5 py-2 text-[13px] sm:flex-nowrap">
              <span className="flex min-w-0 flex-1 items-center gap-2" style={{ paddingLeft: `${p.depth * 1.25}rem` }}>
                {p.depth > 0 && <span className="text-subtle" aria-hidden>└</span>}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.title}</span>
                  {(p.path || p.note) && <span className="block truncate text-xs text-muted">{[p.path, p.note].filter(Boolean).join(" · ")}</span>}
                </span>
              </span>
              {p.assignee && <span className="hidden text-xs text-muted sm:inline">{p.assignee.name}</span>}
              {w.can.edit ? (
                <select aria-label={`Status van ${p.title}`} value={p.status} onChange={(e) => run(() => setPageStatusAction(p.id, e.target.value as PageStatusKey), true)}
                  className={cn("h-7 rounded-md border border-border bg-surface px-1.5 text-[12.5px]", p.status === "DONE" && "text-success")}>
                  {PAGE_STATUS_KEYS.map((k) => <option key={k} value={k}>{PAGE_STATUS[k].label}</option>)}
                </select>
              ) : <Badge tone={PAGE_STATUS[p.status].tone}>{PAGE_STATUS[p.status].label}</Badge>}
              {w.can.edit && (
                <span className="flex">
                  <IconBtn label={`${p.title} omhoog`} disabled={p.first} onClick={() => run(() => movePageAction(p.id, "up"), true)}><ArrowUp className="size-3.5" /></IconBtn>
                  <IconBtn label={`${p.title} omlaag`} disabled={p.last} onClick={() => run(() => movePageAction(p.id, "down"), true)}><ArrowDown className="size-3.5" /></IconBtn>
                  <IconBtn label={`${p.title} bewerken`} onClick={() => setEditing(p)}><Pencil className="size-3.5" /></IconBtn>
                  <IconBtn label={`${p.title} verwijderen`} onClick={() => setRemoving(p)}><Trash2 className="size-3.5" /></IconBtn>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <PageModal open={!!editing} page={editing === "new" ? null : editing} pages={rows} staff={staff}
        onClose={() => setEditing(null)}
        onSave={async (input) => { const ok = await run(() => (editing && editing !== "new" ? updatePageAction(editing.id, input) : addPageAction(w.id, input))); if (ok) setEditing(null); return ok; }} />
      <ImportModal open={importing} onClose={() => setImporting(false)} onImport={async (text) => { const ok = await run(() => importSitemapAction(w.id, text)); if (ok) setImporting(false); }} />
      <ConfirmDialog open={!!removing} title={`Pagina "${removing?.title}" verwijderen?`} confirmLabel="Verwijderen"
        description="Onderliggende pagina's worden ook verwijderd."
        onCancel={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePageAction(removing.id)); setRemoving(null); }} />
    </Card>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="rounded p-1.5 text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30">{children}</button>;
}

function PageModal({ open, page, pages, staff, onClose, onSave }: {
  open: boolean; page: Page | null; pages: (Page & { depth: number })[]; staff: { id: string; name: string }[]; onClose: () => void;
  onSave: (input: Record<string, unknown>) => Promise<boolean>;
}) {
  const [pending, setPending] = useState(false);
  // Alleen pagina's op niveau 1 en 2 kunnen ouder zijn; niet de pagina zelf of haar onderliggende pagina's
  const descendants = useMemo(() => {
    if (!page) return new Set<string>();
    const set = new Set<string>([page.id]);
    let grew = true;
    while (grew) { grew = false; for (const p of pages) if (p.parentId && set.has(p.parentId) && !set.has(p.id)) { set.add(p.id); grew = true; } }
    return set;
  }, [page, pages]);
  const parents = pages.filter((p) => p.depth < 2 && !descendants.has(p.id));
  return (
    <Modal open={open} onClose={onClose} title={page ? "Pagina bewerken" : "Pagina toevoegen"}>
      {open && (
        <form className="grid gap-4 sm:grid-cols-2" aria-label="Pagina" onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setPending(true);
          await onSave({ title: fd.get("title"), path: fd.get("path") || null, parentId: fd.get("parentId") || null, status: fd.get("status"), assigneeId: fd.get("assigneeId") || null, note: fd.get("note") || null });
          setPending(false);
        }}>
          <TextField name="title" label="Naam" required defaultValue={page?.title} autoFocus />
          <TextField name="path" label="Adres (optioneel)" placeholder="/diensten/webdesign" defaultValue={page?.path ?? ""} />
          <SelectField name="parentId" label="Onder pagina" defaultValue={page?.parentId ?? ""} options={[{ value: "", label: "Hoofdniveau" }, ...parents.map((p) => ({ value: p.id, label: `${"— ".repeat(p.depth)}${p.title}` }))]} />
          <SelectField name="status" label="Status" defaultValue={page?.status ?? "TODO"} options={PAGE_STATUS_KEYS.map((k) => ({ value: k, label: PAGE_STATUS[k].label }))} />
          <SelectField name="assigneeId" label="Wie pakt het op" defaultValue={page?.assignee?.id ?? ""} options={[{ value: "", label: "Niemand" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
          <TextField name="note" label="Notitie (optioneel)" defaultValue={page?.note ?? ""} />
          <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={onClose}>Annuleren</Button><Button type="submit" loading={pending}>Opslaan</Button></div>
        </form>
      )}
    </Modal>
  );
}

function ImportModal({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (text: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Lijst met pagina's plakken" description="Eén pagina per regel. Spring in met twee spaties, een tab of een streepje voor subpagina's (max. 3 niveaus). Komt bij de bestaande pagina's.">
      <form className="space-y-4" aria-label="Sitemap plakken" onSubmit={async (e) => { e.preventDefault(); setPending(true); await onImport(text); setPending(false); setText(""); }}>
        <TextAreaField label="Pagina's" rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Home\nDiensten\n  Webdesign\n  SEO\nOver ons\nContact"} className="font-mono text-[13px]" />
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Annuleren</Button><Button type="submit" loading={pending} disabled={!text.trim()}>Toevoegen</Button></div>
      </form>
    </Modal>
  );
}

function MaintenancePanel({ w, checklist, today }: { w: WebsiteDetail; checklist: string[]; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(() => checklist.map((label) => ({ label, done: false, note: "" })));
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
      <Card>
        <CardHeader title="Onderhoudsbeurten" description={w.maintenance === "NONE" ? "Er is geen periodiek onderhoud afgesproken. Een losse beurt vastleggen kan wel." : `${MAINTENANCE[w.maintenance]}${w.maintenanceAssignee ? ` door ${w.maintenanceAssignee.name}` : ""}. Een week voor de volgende beurt komt er automatisch een taak.`}
          actions={w.can.edit && !open ? <Button size="sm" onClick={() => { setItems(checklist.map((label) => ({ label, done: false, note: "" }))); setDate(today); setNotes(""); setOpen(true); }}><Plus className="size-3.5" />Onderhoud vastleggen</Button> : undefined} />
        {open && (
          <form className="space-y-3 border-t border-border px-5 py-4" aria-label="Onderhoud vastleggen" onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const res = await recordMaintenanceAction(w.id, { performedAt: date, items, notes: notes || null });
            setPending(false);
            toast(res.message, res.ok ? "success" : "error");
            if (res.ok) { setOpen(false); router.refresh(); }
          }}>
            <TextField type="date" label="Uitgevoerd op" value={date} max={today} onChange={(e) => setDate(e.target.value)} containerClassName="max-w-48" />
            <ul className="space-y-1.5" aria-label="Checklist">
              {items.map((it, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
                    <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={it.done} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))} />
                    {it.label}
                  </label>
                  <input aria-label={`Opmerking bij ${it.label}`} placeholder="Opmerking" value={it.note} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))}
                    className="h-7 w-full rounded-md border border-border bg-surface px-2 text-[12.5px] sm:w-56" />
                </li>
              ))}
            </ul>
            <TextAreaField label="Toelichting (optioneel)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Annuleren</Button><Button type="submit" loading={pending}>Opslaan</Button></div>
          </form>
        )}
        {w.runs.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen onderhoud vastgelegd.</p> : (
          <ul className="divide-y divide-border border-t border-border" aria-label="Onderhoudshistorie">
            {w.runs.map((r) => (
              <li key={r.id} className="px-5 py-3 text-[13px]">
                <details>
                  <summary className="flex cursor-pointer items-center gap-2">
                    <span className="flex-1 font-medium">{formatDateLong(r.performedAt)}</span>
                    <span className="text-muted">{r.by}</span>
                    <Badge tone={r.done === r.items.length ? "success" : "warning"}>{r.done}/{r.items.length}</Badge>
                  </summary>
                  <ul className="mt-2 space-y-1 pl-1">
                    {r.items.map((it, i) => <li key={i} className={it.done ? "" : "text-warning"}>{it.done ? "✓" : "✗"} {it.label}{it.note ? <span className="text-muted"> – {it.note}</span> : null}</li>)}
                  </ul>
                  {r.notes && <p className="mt-2 whitespace-pre-line text-muted">{r.notes}</p>}
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="h-fit">
        <CardHeader title="Planning" />
        <dl className="px-5 pb-4 text-[13px]">
          <div className="flex justify-between py-1"><dt className="text-muted">Frequentie</dt><dd>{MAINTENANCE[w.maintenance]}</dd></div>
          <div className="flex justify-between py-1"><dt className="text-muted">Volgende beurt</dt><dd><MaintenanceCell r={w} /></dd></div>
          <div className="flex justify-between py-1"><dt className="text-muted">Laatste beurt</dt><dd>{w.runs[0] ? nlDate(w.runs[0].performedAt) : "–"}</dd></div>
        </dl>
      </Card>
    </div>
  );
}
