"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Copy, FileUp, Lock, Send, Trash2, Upload, X } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { SidePanel } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatBytes, formatDate, formatDateTime } from "@/lib/format";
import type { TransferRow } from "@/server/transfers";
import { createTransferAction, deleteTransfersAction, finalizeTransferAction, revokeTransferAction } from "./actions";

type Opt = { value: string; label: string };
type Limits = { maxFileBytes: number; maxTotalBytes: number; maxDays: number; maxFiles: number; capBytes: number; usedBytes: number };

const STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actief", tone: "success" }, EXPIRED: { label: "Verlopen", tone: "neutral" }, REVOKED: { label: "Ingetrokken", tone: "danger" }, DRAFT: { label: "Concept", tone: "neutral" },
};

function upload(url: string, file: File, onProgress: (loaded: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload van ${file.name} mislukt (${xhr.status})`)));
    xhr.onerror = () => reject(new Error(`Upload van ${file.name} mislukt. Controleer je verbinding.`));
    xhr.send(file);
  });
}

export function TransferTool({ rows, clients, projects, mode, canCreate, canRevoke, canDeleteAll, limits }: {
  rows: TransferRow[]; clients: Opt[]; projects: (Opt & { clientId: string | null })[]; mode: "s3" | "local" | "none";
  canCreate: boolean; canRevoke: boolean; canDeleteAll: boolean; limits: Limits;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(params.get("open"));
  const open = rows.find((r) => r.id === openId) ?? null;
  const [snapshot, setSnapshot] = useState<TransferRow | null>(null);
  const shown = open ?? snapshot;
  const [revoking, setRevoking] = useState<TransferRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<TransferRow | "all" | null>(null);
  const finished = rows.filter((r) => r.status !== "ACTIVE" && (r.mine || canDeleteAll));
  const copy = async (link: string) => { await navigator.clipboard.writeText(link); toast("Link gekopieerd."); };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      {canCreate && <NewTransfer clients={clients} projects={projects} mode={mode} limits={limits} onDone={(id) => { router.refresh(); setOpenId(id); }} />}
      <Card className="h-fit">
        <CardHeader title="Verstuurde transfers" description={`Opslag in gebruik: ${formatBytes(limits.usedBytes)} van ${formatBytes(limits.capBytes)}`}
          actions={canRevoke && finished.length > 1 ? <Button variant="secondary" size="sm" onClick={() => setDeleting("all")}><Trash2 className="size-4" />Ingetrokken en verlopen verwijderen ({finished.length})</Button> : undefined} />
        {rows.length === 0 ? (
          <div className="px-5 pb-5"><EmptyState icon={Send} title="Nog geen transfers" description="Verstuurde transfers verschijnen hier, met wie wat heeft gedownload." /></div>
        ) : (
          <ul className="divide-y divide-border border-t border-border" aria-label="Transfers">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center hover:bg-surface-2">
                <button type="button" onClick={() => { setSnapshot(r); setOpenId(r.id); }} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-5 pr-3 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{r.title || r.files[0]?.name || "Transfer"}</span>
                      {r.hasPassword && <Lock className="size-3.5 text-muted" aria-label="Met wachtwoord" />}
                    </div>
                    <div className="truncate text-[12.5px] text-muted">
                      {r.files.length} bestand{r.files.length === 1 ? "" : "en"} · {formatBytes(r.totalBytes)} · {formatDate(r.createdAt)}
                      {r.recipients.length ? ` · aan ${r.recipients.join(", ")}` : ""}{!r.mine ? ` · door ${r.sender.name}` : ""}
                    </div>
                  </div>
                  <span className="text-[12.5px] text-muted">{r.downloads.length}× gedownload</span>
                  <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                </button>
                <div className="w-12 shrink-0 pr-3 text-right">
                  {canRevoke && r.status !== "ACTIVE" && (r.mine || canDeleteAll) && (
                    <button type="button" onClick={() => setDeleting(r)} aria-label={`${r.title || r.files[0]?.name || "Transfer"} verwijderen`} title="Verwijderen"
                      className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-danger"><Trash2 className="size-4" /></button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <SidePanel open={!!open} onClose={() => setOpenId(null)} title={shown?.title || "Transfer"} description={shown ? `Verstuurd ${formatDateTime(shown.createdAt)} door ${shown.sender.name}` : undefined}
        footer={shown && canRevoke && (shown.mine || canDeleteAll) ? (shown.status === "ACTIVE"
          ? <Button variant="danger" onClick={() => setRevoking(shown)}><Trash2 className="size-4" />Intrekken</Button>
          : <Button variant="secondary" onClick={() => setDeleting(shown)}><Trash2 className="size-4" />Verwijderen</Button>) : undefined}>
        {shown && (
          <div className="space-y-5 text-[13.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS[shown.status].tone}>{STATUS[shown.status].label}</Badge>
              {shown.status === "ACTIVE" && <span className="text-muted">Verloopt {formatDateTime(shown.expiresAt)}</span>}
              {shown.hasPassword && <Badge>Wachtwoord</Badge>}
            </div>
            {shown.status === "ACTIVE" && (
              <div className="flex gap-2">
                <input readOnly value={shown.link} aria-label="Downloadlink" className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-3 py-2 text-[13px]" onFocus={(e) => e.target.select()} />
                <Button variant="secondary" onClick={() => copy(shown.link)}><Copy className="size-4" />Kopieer</Button>
              </div>
            )}
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-muted">Ontvangers</dt><dd>{shown.recipients.join(", ") || "Alleen via link"}</dd>
              {shown.client && (<><dt className="text-muted">Klant</dt><dd>{shown.client.name}</dd></>)}
              {shown.project && (<><dt className="text-muted">Project</dt><dd>{shown.project.name}</dd></>)}
              {shown.message && (<><dt className="text-muted">Bericht</dt><dd className="whitespace-pre-wrap">{shown.message}</dd></>)}
            </dl>
            <section>
              <h3 className="mb-2 font-semibold">Bestanden ({formatBytes(shown.totalBytes)})</h3>
              <ul className="space-y-1">{shown.files.map((f) => <li key={f.id} className="flex justify-between gap-3"><span className="truncate">{f.name}</span><span className="shrink-0 text-muted">{formatBytes(f.size)}</span></li>)}</ul>
              {shown.status !== "ACTIVE" && <p className="mt-2 text-muted">De bestanden zijn verwijderd; alleen de historie blijft bewaard.</p>}
            </section>
            <section>
              <h3 className="mb-2 font-semibold">Downloads ({shown.downloads.length})</h3>
              {shown.downloads.length === 0 ? <p className="text-muted">Nog niet gedownload.</p> : (
                <ul className="space-y-1" aria-label="Downloadlog">{shown.downloads.map((d) => <li key={d.id} className="flex justify-between gap-3"><span className="truncate">{d.fileName}</span><span className="shrink-0 text-muted">{formatDateTime(d.at)}</span></li>)}</ul>
              )}
            </section>
          </div>
        )}
      </SidePanel>

      <ConfirmDialog open={!!revoking} title="Transfer intrekken?" confirmLabel="Intrekken" loading={busy}
        description="De downloadlink werkt direct niet meer en de bestanden worden definitief verwijderd. De historie blijft bewaard."
        onCancel={() => setRevoking(null)}
        onConfirm={async () => {
          if (!revoking) return;
          setBusy(true);
          const r = await revokeTransferAction(revoking.id);
          setBusy(false);
          toast(r.message, r.ok ? "success" : "error");
          if (r.ok) { setRevoking(null); router.refresh(); }
        }} />

      <ConfirmDialog open={!!deleting} loading={busy}
        title={deleting === "all" ? `${finished.length} transfers verwijderen?` : "Transfer verwijderen?"}
        confirmLabel="Verwijderen"
        description={deleting === "all"
          ? "Alle ingetrokken en verlopen transfers verdwijnen uit dit overzicht. De bestanden waren al verwijderd. Je kunt ze nog terughalen uit de prullenbak."
          : "De transfer verdwijnt uit dit overzicht. De bestanden waren al verwijderd. Je kunt hem nog terughalen uit de prullenbak."}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          setBusy(true);
          const r = await deleteTransfersAction(deleting === "all" ? undefined : deleting.id);
          setBusy(false);
          toast(r.message, r.ok ? "success" : "error");
          if (r.ok) {
            if (deleting !== "all" && openId === deleting.id) setOpenId(null);
            setDeleting(null); router.refresh();
          }
        }} />
    </div>
  );
}

function NewTransfer({ clients, projects, mode, limits, onDone }: { clients: Opt[]; projects: (Opt & { clientId: string | null })[]; mode: string; limits: Limits; onDone: (id: string) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [v, setV] = useState({ title: "", recipients: "", message: "", days: "7", password: "", clientId: "", projectId: "", notify: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ id: string; link: string } | null>(null);
  const total = files.reduce((s, f) => s + f.size, 0);
  const projectOpts = useMemo(() => projects.filter((p) => !v.clientId || p.clientId === v.clientId), [projects, v.clientId]);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const add = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list); // direct kopiëren: de FileList wordt hierna leeggemaakt
    setFiles((cur) => {
      const names = new Set(cur.map((f) => `${f.name}:${f.size}`));
      return [...cur, ...picked.filter((f) => !names.has(`${f.name}:${f.size}`))];
    });
    setErrors((e) => ({ ...e, files: "" }));
  };

  if (mode === "none") {
    return (
      <Card className="h-fit"><CardHeader title="Nieuwe transfer" />
        <div className="px-5 pb-5 text-[13.5px] text-muted">De bestandsopslag is nog niet ingesteld. Een beheerder moet de S3/R2-gegevens (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY) invullen in de hostingomgeving. Tot die tijd kunnen er geen bestanden worden verstuurd.</div>
      </Card>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (!files.length) fe.files = "Kies minstens één bestand";
    else if (files.length > limits.maxFiles) fe.files = `Maximaal ${limits.maxFiles} bestanden per transfer`;
    else if (files.some((f) => f.size > limits.maxFileBytes)) fe.files = `Een bestand mag maximaal ${formatBytes(limits.maxFileBytes)} zijn`;
    else if (total > limits.maxTotalBytes) fe.files = `Samen maximaal ${formatBytes(limits.maxTotalBytes)}`;
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setProgress(0);
    try {
      const r = await createTransferAction({
        title: v.title, message: v.message, recipients: v.recipients.split(/[\s,;]+/), expiresInDays: v.days, password: v.password,
        clientId: v.clientId, projectId: v.projectId, notifyOnDownload: v.notify, files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })),
      });
      if (!r.ok) { setErrors(r.fieldErrors ?? {}); toast(r.message, "error"); setProgress(null); return; }
      const loaded = new Array(files.length).fill(0);
      const tick = () => setProgress(Math.round((loaded.reduce((a, b) => a + b, 0) / Math.max(total, 1)) * 100));
      // maximaal 3 tegelijk uploaden
      const queue = r.data!.uploads.map((u, i) => ({ u, i }));
      await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
        for (let job = queue.shift(); job; job = queue.shift()) {
          const { u, i } = job;
          await upload(u.url, files[i], (n) => { loaded[i] = n; tick(); });
          loaded[i] = files[i].size; tick();
        }
      }));
      const fin = await finalizeTransferAction(r.data!.id);
      toast(fin.message, fin.ok ? "success" : "error");
      if (fin.ok) {
        setResult({ id: r.data!.id, link: fin.data!.link });
        setFiles([]); setV((s) => ({ ...s, title: "", message: "", password: "", recipients: "" }));
        onDone(r.data!.id);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Uploaden mislukt.", "error");
    }
    setProgress(null);
  };

  return (
    <Card className="h-fit">
      <CardHeader title="Nieuwe transfer" description={`Tot ${formatBytes(limits.maxFileBytes)} per bestand, ${formatBytes(limits.maxTotalBytes)} per transfer.`} />
      <form onSubmit={submit} className="space-y-4 px-5 pb-5" noValidate>
        {result && (
          <div className="space-y-2 rounded-md border border-border bg-surface-2 p-3 text-[13px]">
            <div className="flex items-center justify-between"><strong>Klaar om te delen</strong><button type="button" aria-label="Sluiten" onClick={() => setResult(null)}><X className="size-4" /></button></div>
            <div className="flex gap-2">
              <input readOnly value={result.link} aria-label="Nieuwe downloadlink" className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2 py-1.5" onFocus={(e) => e.target.select()} />
              <Button type="button" size="sm" variant="secondary" onClick={async () => { await navigator.clipboard.writeText(result.link); toast("Link gekopieerd."); }}><Copy className="size-4" />Kopieer</Button>
            </div>
          </div>
        )}
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
          className={`rounded-lg border-2 border-dashed p-5 text-center ${drag ? "border-accent bg-accent/5" : errors.files ? "border-danger" : "border-border"}`}>
          <FileUp className="mx-auto mb-2 size-6 text-muted" />
          <p className="text-[13.5px]">Sleep bestanden hierheen of</p>
          <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => input.current?.click()}>Bestanden kiezen</Button>
          <input ref={input} type="file" multiple hidden aria-label="Bestanden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </div>
        {errors.files && <p className="text-[12.5px] text-danger" role="alert">{errors.files}</p>}
        {files.length > 0 && (
          <ul className="max-h-48 space-y-1 overflow-auto text-[13px]" aria-label="Gekozen bestanden">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-muted">{formatBytes(f.size)}</span>
                <button type="button" aria-label={`${f.name} verwijderen`} disabled={progress !== null} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}><X className="size-3.5" /></button>
              </li>
            ))}
            <li className="pt-1 text-muted">Totaal {formatBytes(total)}</li>
          </ul>
        )}
        <TextField label="Titel" value={v.title} onChange={set("title")} placeholder="Bijv. Fotoshoot december" error={errors.title} />
        <TextField label="Ontvangers (e-mail)" value={v.recipients} onChange={set("recipients")} placeholder="naam@klant.nl, …" hint="Optioneel. Zonder ontvangers deel je zelf de link." error={errors.recipients} />
        <TextAreaField label="Persoonlijk bericht" value={v.message} onChange={set("message")} rows={3} error={errors.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Geldig (dagen)" type="number" min={1} max={limits.maxDays} value={v.days} onChange={set("days")} error={errors.expiresInDays} hint={`Maximaal ${limits.maxDays} dagen`} />
          <TextField label="Wachtwoord" type="password" autoComplete="new-password" value={v.password} onChange={set("password")} error={errors.password} hint="Optioneel, deel het apart" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Klant" value={v.clientId} onChange={(e) => setV((s) => ({ ...s, clientId: e.target.value, projectId: "" }))} options={[{ value: "", label: "Geen" }, ...clients]} error={errors.clientId} />
          <SelectField label="Project" value={v.projectId} onChange={set("projectId")} options={[{ value: "", label: "Geen" }, ...projectOpts]} error={errors.projectId} />
        </div>
        <Checkbox label="Laat me weten wanneer er is gedownload" checked={v.notify} onChange={(e) => setV((s) => ({ ...s, notify: e.target.checked }))} />
        {progress !== null && <Progress value={progress} label="Uploaden" />}
        <Button type="submit" disabled={progress !== null} className="w-full"><Upload className="size-4" />{progress !== null ? "Bezig met uploaden…" : "Uploaden en link maken"}</Button>
        {mode === "local" && <p className="text-[12px] text-muted">Ontwikkelmodus: bestanden worden lokaal opgeslagen.</p>}
      </form>
    </Card>
  );
}
