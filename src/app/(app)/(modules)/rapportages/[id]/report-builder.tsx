"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive, ArchiveRestore, Check, CheckCircle2, Copy, Eye, FileDown, LayoutTemplate, Link2, MoreHorizontal, PencilLine, Send, Trash2, Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dropdown, MenuItem, MenuSeparator } from "@/components/ui/dropdown-menu";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { BlocksEditor } from "@/components/report/blocks-editor";
import { ReportView } from "@/components/report/report-view";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { REPORT_STATUS, REPORT_TYPES, WORK_STATUSES, type Block, type ReportStatusKey } from "@/lib/reports";
import type { ReportDetail } from "@/server/reports";
import {
  approveAction, archiveAction, createTemplateAction, deleteReportAction, fillFromWorkspaceAction, finishImageAction, reopenAction, revokeShareAction,
  saveBlocksAction, setStatusAction, shareAction, startImageAction, updateMetaAction,
} from "../actions";

type Opt = { id: string; name: string };
type SaveState = "idle" | "saving" | "saved" | "error";

export function ReportBuilder({ r, staff, projects, mailReady }: { r: ReportDetail; staff: Opt[]; projects: (Opt & { clientId: string | null })[]; mailReady: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [blocks, setBlocks] = useState<Block[]>(r.blocks);
  const [images, setImages] = useState<Record<string, string>>(r.images);
  const [save, setSave] = useState<SaveState>("idle");
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [confirm, setConfirm] = useState<null | "delete" | "approve">(null);
  const [asTemplate, setAsTemplate] = useState(false);
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(blocks);
  latest.current = blocks;

  useEffect(() => { setBlocks(r.blocks); first.current = true; }, [r.blocks]);
  useEffect(() => { setImages(r.images); }, [r.images]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setSave("saving");
    const res = await saveBlocksAction(r.id, latest.current);
    setSave(res.ok ? "saved" : "error");
    if (!res.ok) toast(res.message, "error");
    return res.ok;
  }, [r.id, toast]);

  // Automatisch opslaan, 800 ms na de laatste wijziging
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!r.can.edit) return;
    setSave("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [blocks, r.can.edit, flush]);

  // Niet weggaan met onopgeslagen wijzigingen
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (save === "saving") { e.preventDefault(); } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [save]);

  const run = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>, opts: { flushFirst?: boolean } = {}) => {
    setBusy(key);
    if (opts.flushFirst && r.can.edit && !(await flush())) { setBusy(null); return; }
    const res = await fn();
    setBusy(null);
    toast(res.message, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
    return res.ok;
  };

  const st = REPORT_STATUS[r.status];
  const pdfHref = `/rapportages/${r.id}/pdf`;
  const viewData = { title: r.title, typeLabel: REPORT_TYPES[r.type as keyof typeof REPORT_TYPES] ?? r.type, clientName: r.client.name, periodLabel: r.period, code: r.code, blocks };
  const logoUrl = r.client.hasLogo ? `/api/klantlogo/${r.client.id}` : null;

  const builder = (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        {!r.can.edit && (
          <div className="mb-3 rounded-lg border border-border bg-surface-2 px-4 py-3 text-[13px] text-muted">
            {r.can.reopen ? "Deze rapportage is goedgekeurd en ligt vast. Heropen hem om nog iets te wijzigen; eerder gedeelde versies blijven ongewijzigd." : "Je kunt deze rapportage bekijken, maar niet bewerken."}
          </div>
        )}
        <BlocksEditor blocks={blocks} onChange={setBlocks} readOnly={!r.can.edit} selected={selected} onSelect={setSelected}
          features={{
            staff, images,
            canFill: (b) => b.type === "work" || b.type === "kpis" || (b.type === "goal" && !!r.project),
            fill: async (blockId) => {
              if (!(await flush())) return null;
              const res = await fillFromWorkspaceAction(r.id, blockId);
              toast(res.message, res.ok ? "success" : "error");
              return res.ok && res.data ? res.data.block : null;
            },
            upload: r.can.upload ? async (file) => {
              const s = await startImageAction(r.id, { name: file.name, size: file.size, type: file.type });
              if (!s.ok || !s.data) { toast(s.message, "error"); return null; }
              const put = await fetch(s.data.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
              if (!put.ok) { toast(`Upload van ${file.name} mislukt.`, "error"); return null; }
              const f = await finishImageAction(r.id, s.data.fileId);
              if (!f.ok) { toast(f.message, "error"); return null; }
              if (f.data?.url) setImages((m) => ({ ...m, [s.data!.fileId]: f.data!.url! }));
              return { fileId: s.data.fileId, url: f.data?.url ?? null };
            } : undefined,
          }} />
      </div>
      <div className="min-w-0">
        <div className="sticky top-20">
          <div className="mb-2 flex items-center justify-between text-[12.5px] text-muted">
            <span className="flex items-center gap-1.5"><Eye className="size-3.5" />Voorbeeld zoals de klant het ziet</span>
            <a href={pdfHref} target="_blank" rel="noopener" className="flex items-center gap-1 hover:text-accent"><FileDown className="size-3.5" />PDF-voorbeeld</a>
          </div>
          <div className="max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl border border-border bg-bg p-4 sm:p-6">
            <ReportView data={viewData} logoUrl={logoUrl} images={images} highlight={selected}
              onSelect={(id) => { setSelected(id); document.getElementById(`blok-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }} />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={st.tone}>{st.label}</Badge>
        {r.can.edit && (
          <select aria-label="Status" className="h-8 rounded-md border border-border bg-surface px-2 text-[13px]" value={r.status}
            onChange={(e) => { const next = e.target.value as ReportStatusKey; void run("status", () => setStatusAction(r.id, next), { flushFirst: true }); }}>
            {WORK_STATUSES.map((s) => <option key={s} value={s}>{REPORT_STATUS[s].label}</option>)}
          </select>
        )}
        <span className="text-[12.5px] text-muted" aria-live="polite">
          {save === "saving" ? "Opslaan…" : save === "saved" ? <span className="inline-flex items-center gap-1"><Check className="size-3.5" />Opgeslagen</span> : save === "error" ? "Niet opgeslagen" : ""}
        </span>
        <span className="flex-1" />
        {r.can.approve && <Button size="sm" loading={busy === "approve"} onClick={() => setConfirm("approve")}><CheckCircle2 className="size-4" />Goedkeuren</Button>}
        {r.can.share && <Button size="sm" onClick={() => setSharing(true)}><Send className="size-4" />Delen met klant</Button>}
        {r.can.reopen && <Button size="sm" variant="secondary" loading={busy === "reopen"} onClick={() => run("reopen", () => reopenAction(r.id))}><PencilLine className="size-4" />Heropenen</Button>}
        <a href={pdfHref} target="_blank" rel="noopener" className={buttonClasses("secondary", "sm")}><FileDown className="size-4" />PDF</a>
        <Dropdown label="Meer acties" trigger={({ toggle }) => <Button size="sm" variant="ghost" onClick={toggle} aria-label="Meer acties"><MoreHorizontal className="size-4" /></Button>}>
          {(close: () => void) => (
            <>
              {r.can.saveTemplate && <MenuItem icon={LayoutTemplate} onSelect={() => { close(); setAsTemplate(true); }}>Opslaan als sjabloon</MenuItem>}
              {(r.status === "APPROVED" || r.status === "SHARED") && r.can.reopen && <MenuItem icon={Archive} onSelect={() => { close(); void run("archive", () => archiveAction(r.id, true)); }}>Archiveren</MenuItem>}
              {r.status === "ARCHIVED" && r.can.reopen && <MenuItem icon={ArchiveRestore} onSelect={() => { close(); void run("archive", () => archiveAction(r.id, false)); }}>Uit archief halen</MenuItem>}
              {r.can.delete && <><MenuSeparator /><MenuItem icon={Trash2} onSelect={() => { close(); setConfirm("delete"); }}>Verwijderen</MenuItem></>}
            </>
          )}
        </Dropdown>
      </div>

      <Tabs className="[&>[role=tablist]]:mb-5" items={[
        { key: "bouwer", label: "Bouwer", content: builder },
        { key: "gegevens", label: "Gegevens", content: <MetaForm r={r} staff={staff} projects={projects.filter((p) => p.clientId === r.client.id)} onSaved={() => router.refresh()} /> },
        { key: "delen", label: "Delen", count: r.shares.filter((s) => s.active).length, content: <SharesPanel r={r} onShare={r.can.share ? () => setSharing(true) : undefined} canRevoke={r.can.revoke} /> },
        { key: "historie", label: "Historie", content: <History r={r} /> },
      ]} />

      <ConfirmDialog open={confirm === "approve"} tone="primary" title="Rapportage goedkeuren?" confirmLabel="Goedkeuren" loading={busy === "approve"}
        description="De huidige inhoud wordt vastgelegd als versie die je kunt delen met de klant. Daarna kun je pas wijzigen na heropenen."
        onCancel={() => setConfirm(null)} onConfirm={async () => { const ok = await run("approve", () => approveAction(r.id), { flushFirst: true }); if (ok) setConfirm(null); }} />
      <ConfirmDialog open={confirm === "delete"} title="Rapportage verwijderen?" confirmLabel="Verwijderen" loading={busy === "delete"}
        description="De rapportage gaat naar de prullenbak en gedeelde links werken direct niet meer."
        onCancel={() => setConfirm(null)} onConfirm={async () => { setBusy("delete"); const res = await deleteReportAction(r.id); setBusy(null); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.push("/rapportages"); }} />
      <ShareModal open={sharing} r={r} mailReady={mailReady} onClose={() => setSharing(false)} onDone={() => router.refresh()} />
      <TemplateModal open={asTemplate} r={r} onClose={() => setAsTemplate(false)} />
    </>
  );
}

function MetaForm({ r, staff, projects, onSaved }: { r: ReportDetail; staff: Opt[]; projects: Opt[]; onSaved: () => void }) {
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const ro = !r.can.edit;
  return (
    <Card>
      <CardHeader title="Gegevens" description="Titel, type, periode en wie verantwoordelijk is. De klant ligt vast." />
      <form className="grid gap-4 px-5 pb-5 sm:grid-cols-2" aria-label="Rapportagegegevens" onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const v = Object.fromEntries(fd) as Record<string, string>;
        setPending(true);
        const res = await updateMetaAction(r.id, { ...v, projectId: v.projectId || null, ownerId: v.ownerId || null, reviewerId: v.reviewerId || null, dueDate: v.dueDate || null });
        setPending(false);
        setErrors(res.ok ? {} : res.fieldErrors ?? {});
        toast(res.message, res.ok ? "success" : "error");
        if (res.ok) onSaved();
      }}>
        <TextField name="title" label="Titel" defaultValue={r.title} required disabled={ro} error={errors.title} containerClassName="sm:col-span-2" />
        <SelectField name="type" label="Type" defaultValue={r.type} disabled={ro} options={Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }))} />
        <TextField label="Klant" value={r.client.name} disabled readOnly />
        <TextField name="periodStart" type="date" label="Periode vanaf" defaultValue={r.periodStart} required disabled={ro} error={errors.periodStart} />
        <TextField name="periodEnd" type="date" label="Periode tot en met" defaultValue={r.periodEnd} required disabled={ro} error={errors.periodEnd} />
        <SelectField name="projectId" label="Project (optioneel)" defaultValue={r.project?.id ?? ""} disabled={ro} options={[{ value: "", label: "Geen project" }, ...projects.map((p) => ({ value: p.id, label: p.name })), ...(r.project && !projects.some((p) => p.id === r.project!.id) ? [{ value: r.project.id, label: r.project.name }] : [])]} />
        <TextField name="dueDate" type="date" label="Deadline" defaultValue={r.dueDate ?? ""} disabled={ro} />
        <SelectField name="ownerId" label="Verantwoordelijk" defaultValue={r.owner?.id ?? ""} disabled={ro} options={[{ value: "", label: "Niemand" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
        <SelectField name="reviewerId" label="Controleert" defaultValue={r.reviewer?.id ?? ""} disabled={ro} options={[{ value: "", label: "Niemand" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
        {!ro && <div className="sm:col-span-2"><Button type="submit" loading={pending}>Gegevens opslaan</Button></div>}
        <p className="text-xs text-muted sm:col-span-2">
          {r.template && <>Gemaakt met sjabloon <strong>{r.template.name}</strong>. </>}
          {r.schedule && <>Onderdeel van de planning <Link href="/rapportages/planning" className="text-accent hover:underline">{r.schedule.title}</Link>.</>}
        </p>
      </form>
    </Card>
  );
}

function SharesPanel({ r, onShare, canRevoke }: { r: ReportDetail; onShare?: () => void; canRevoke: boolean }) {
  const toast = useToast();
  const router = useRouter();
  return (
    <Card>
      <CardHeader title="Gedeelde links" description="Iedere link toont een vaste, goedgekeurde versie. Intrekken kan altijd."
        actions={onShare ? <Button size="sm" onClick={onShare}><Send className="size-4" />Nieuwe link</Button> : undefined} />
      {r.shares.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">{["APPROVED", "SHARED", "ARCHIVED"].includes(r.status) ? "Nog niet gedeeld." : "Keur de rapportage eerst goed; daarna kun je hem delen."}</p> : (
        <ul className="divide-y divide-border border-t border-border" aria-label="Gedeelde links">
          {r.shares.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13px]">
              <div className="min-w-0 flex-1">
                <p className="font-medium">Versie {s.version} · {s.recipients.length ? s.recipients.join(", ") : "via link"}</p>
                <p className="text-xs text-muted">Door {s.by} op {formatDateTime(s.at)}{s.expiresAt ? ` · geldig tot ${formatDateLong(s.expiresAt)}` : " · geen vervaldatum"} · {s.views}× bekeken{s.downloads ? ` · ${s.downloads}× PDF` : ""}{s.lastViewedAt ? ` · laatst ${formatDateTime(s.lastViewedAt)}` : ""}</p>
              </div>
              {s.active ? <Badge tone="success">Actief</Badge> : <Badge>{s.revokedAt ? "Ingetrokken" : "Verlopen"}</Badge>}
              {s.active && (
                <>
                  <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(s.url); toast("Link gekopieerd."); }}><Copy className="size-3.5" />Kopieer</Button>
                  <a href={s.url} target="_blank" rel="noopener" className={buttonClasses("ghost", "sm")}><Link2 className="size-3.5" />Openen</a>
                  {canRevoke && <Button size="sm" variant="ghost" onClick={async () => { const res = await revokeShareAction(s.id); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.refresh(); }}><Undo2 className="size-3.5" />Intrekken</Button>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function History({ r }: { r: ReportDetail }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
      <Card>
        <CardHeader title="Historie" />
        <ol className="px-5 pb-4" aria-label="Historie">
          {r.events.map((e) => (
            <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
              <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border" />
              <p className="text-[13px]">{e.summary}</p>
              <p className="text-xs text-muted">{e.by} · {formatDateTime(e.at)}</p>
            </li>
          ))}
        </ol>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Goedgekeurde versies" />
        {r.versions.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen.</p> : (
          <ul className="px-5 pb-4 text-[13px]">{r.versions.map((v) => <li key={v.id} className="flex justify-between py-1"><span>Versie {v.version}</span><span className="text-muted">{formatDateTime(v.at)}</span></li>)}</ul>
        )}
      </Card>
    </div>
  );
}

function ShareModal({ open, r, mailReady, onClose, onDone }: { open: boolean; r: ReportDetail; mailReady: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const close = () => { setResult(null); setErrors({}); onClose(); };
  return (
    <Modal open={open} onClose={close} title="Delen met de klant" description="Je deelt de laatst goedgekeurde versie via een beveiligde online link. Daar kan de klant ook de PDF downloaden.">
      {result ? (
        <div className="space-y-3">
          <p className="text-[13.5px]">De link is klaar:</p>
          <div className="flex gap-2">
            <input readOnly value={result} aria-label="Gedeelde link" className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-3 py-2 text-[13px]" onFocus={(e) => e.target.select()} />
            <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(result); toast("Link gekopieerd."); }}><Copy className="size-4" />Kopieer</Button>
          </div>
          <Button onClick={close}>Klaar</Button>
        </div>
      ) : (
        <form className="space-y-4" aria-label="Rapportage delen" onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const recipients = String(fd.get("recipients") ?? "").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
          const days = String(fd.get("expires") ?? "90");
          setPending(true);
          const res = await shareAction(r.id, { recipients, expiresDays: days === "0" ? null : Number(days), message: String(fd.get("message") ?? "") || undefined });
          setPending(false);
          setErrors(res.ok ? {} : res.fieldErrors ?? {});
          toast(res.message, res.ok ? "success" : "error");
          if (res.ok && res.data) { setResult(res.data.url); onDone(); }
        }}>
          <TextField name="recipients" label="E-mailadressen (optioneel)" placeholder="naam@klant.nl, …" error={Object.entries(errors).find(([k]) => k.startsWith("recipients"))?.[1]}
            hint={mailReady ? "De klant krijgt een e-mail met de link." : "E-mail is nog niet ingesteld: kopieer de link en deel hem zelf."} />
          {mailReady && <TextAreaField name="message" label="Persoonlijk bericht (optioneel)" rows={3} />}
          <SelectField name="expires" label="Link geldig" defaultValue="90" options={[{ value: "30", label: "30 dagen" }, { value: "90", label: "90 dagen" }, { value: "365", label: "1 jaar" }, { value: "0", label: "Geen vervaldatum" }]} />
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={close}>Annuleren</Button><Button type="submit" loading={pending}><Send className="size-4" />Link maken</Button></div>
        </form>
      )}
    </Modal>
  );
}

function TemplateModal({ open, r, onClose }: { open: boolean; r: ReportDetail; onClose: () => void }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Modal open={open} onClose={onClose} title="Opslaan als sjabloon" description="De blokken en hun volgorde worden een sjabloon. Ingevulde cijfers, teksten en afbeeldingen gaan niet mee.">
      <form className="space-y-4" aria-label="Sjabloon opslaan" onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setPending(true);
        const res = await createTemplateAction({ name: fd.get("name"), type: r.type, description: fd.get("description") || null, isActive: true }, r.id);
        setPending(false);
        setErrors(res.ok ? {} : res.fieldErrors ?? {});
        toast(res.message, res.ok ? "success" : "error");
        if (res.ok) onClose();
      }}>
        <TextField name="name" label="Naam" required error={errors.name} defaultValue={`${REPORT_TYPES[r.type as keyof typeof REPORT_TYPES] ?? "Rapportage"} – ${r.client.name}`} />
        <TextAreaField name="description" label="Omschrijving (optioneel)" rows={2} />
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Annuleren</Button><Button type="submit" loading={pending}>Sjabloon opslaan</Button></div>
      </form>
    </Modal>
  );
}
