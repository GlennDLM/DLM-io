"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { CalendarClock, Download, FileUp, Play, RefreshCw, RotateCcw, Square, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import type { ContractStatusKey } from "@/lib/contracts";
import { formatBytes, formatDate } from "@/lib/format";
import {
  activateContractAction, deleteContractAction, endContractAction, finishUploadAction, noticeAction, removeFileAction, renewContractAction, runContractAction,
  startUploadAction, withdrawNoticeAction,
} from "../actions";

function useRun() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) => start(async () => {
    const r = await fn();
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { after?.(); router.refresh(); }
  });
  return { pending, run, router };
}

export function ContractStatusActions({ id, status, hasEnd, today, noticePreview, canEdit, canDelete }: {
  id: string; status: ContractStatusKey; hasEnd: boolean; today: string; noticePreview: string | null; canEdit: boolean; canDelete: boolean;
}) {
  const { pending, run, router } = useRun();
  const [dialog, setDialog] = useState<null | "notice" | "end" | "delete" | "renew">(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const close = () => setDialog(null);
  return (
    <div className="flex flex-wrap gap-2">
      {canEdit && status === "DRAFT" && <Button size="sm" loading={pending} onClick={() => run(() => activateContractAction(id))}><Play className="size-4" />Contract starten</Button>}
      {canEdit && (status === "ACTIVE" || status === "NOTICE_GIVEN") && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => runContractAction(id))}><RefreshCw className="size-4" />Nu bijwerken</Button>}
      {canEdit && status === "ACTIVE" && hasEnd && <Button size="sm" variant="secondary" onClick={() => setDialog("renew")}><RotateCcw className="size-4" />Verlengen</Button>}
      {canEdit && status === "ACTIVE" && <Button size="sm" variant="secondary" onClick={() => setDialog("notice")}><CalendarClock className="size-4" />Opzeggen</Button>}
      {canEdit && status === "NOTICE_GIVEN" && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => withdrawNoticeAction(id))}><Undo2 className="size-4" />Opzegging intrekken</Button>}
      {canEdit && status !== "ENDED" && status !== "DRAFT" && <Button size="sm" variant="secondary" onClick={() => setDialog("end")}><Square className="size-4" />Beëindigen</Button>}
      {canDelete && (status === "DRAFT" || status === "ENDED") && <Button size="sm" variant="ghost" onClick={() => setDialog("delete")}><Trash2 className="size-4" />Verwijderen</Button>}

      <Modal open={dialog === "notice"} onClose={close} title="Contract opzeggen"
        description={noticePreview ? `Bij opzegging vandaag loopt het contract tot en met ${noticePreview}. De einddatum volgt uit de opzegtermijn en de verlengingsperiode.` : undefined}
        footer={<><Button variant="secondary" onClick={close}>Annuleren</Button><Button type="submit" form="notice-form" loading={pending}>Opzegging vastleggen</Button></>}>
        <form id="notice-form" className="grid gap-3" onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([a, b]) => [a, String(b)]));
          run(async () => { const r = await noticeAction(id, v); setErrs(!r.ok ? r.fieldErrors ?? {} : {}); return r; }, close);
        }}>
          <TextField name="date" type="date" label="Datum van opzegging" required defaultValue={today} error={errs.date} />
          <SelectField name="by" label="Opgezegd door" options={[{ value: "klant", label: "Klant" }, { value: "De Leo Media", label: "De Leo Media" }]} />
          <TextAreaField name="reason" label="Reden (optioneel)" rows={3} error={errs.reason} />
        </form>
      </Modal>
      <ConfirmDialog open={dialog === "renew"} title="Contract verlengen?" description="De einddatum schuift op met de verlengingsperiode (standaard 12 maanden)." confirmLabel="Verlengen" tone="primary"
        loading={pending} onCancel={close} onConfirm={() => run(() => renewContractAction(id), close)} />
      <ConfirmDialog open={dialog === "end"} title="Contract nu beëindigen?" description="Er worden daarna geen taken of facturatieverzoeken meer aangemaakt. Gebruik Opzeggen als het contract nog doorloopt tot de einddatum."
        confirmLabel="Beëindigen" loading={pending} onCancel={close} onConfirm={() => run(() => endContractAction(id), close)} />
      <ConfirmDialog open={dialog === "delete"} title="Contract verwijderen?" description="Het contract gaat naar de prullenbak en kan daar worden teruggezet." confirmLabel="Verwijderen"
        loading={pending} onCancel={close} onConfirm={() => run(() => deleteContractAction(id), () => router.push("/sales/contracten"))} />
    </div>
  );
}

function put(url: string, file: File) {
  return fetch(url, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file }).then((r) => { if (!r.ok) throw new Error(`Upload van ${file.name} mislukt (${r.status})`); });
}

export function ContractDocuments({ id, files, canEdit, storageReady }: {
  id: string; files: { id: string; name: string; size: number; uploadedAt: string; by: string }[]; canEdit: boolean; storageReady: boolean;
}) {
  const { pending, run } = useRun();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    try {
      for (const file of [...list]) {
        const s = await startUploadAction(id, { name: file.name, size: file.size, type: file.type });
        if (!s.ok) { toast(s.message, "error"); continue; }
        await put(s.data!.url, file);
        run(() => finishUploadAction(s.data!.fileId));
      }
    } catch (e) { toast(e instanceof Error ? e.message : "Upload mislukt", "error"); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  };
  return (
    <div className="space-y-2 px-4 pb-4">
      {files.length === 0 && <p className="text-[13px] text-muted">Nog geen documenten. Upload hier het ondertekende contract of de getekende offerte.</p>}
      <ul className="divide-y divide-border">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-1.5 text-[13px]">
            <a href={`/sales/contracten/${id}/documenten/${f.id}`} className="flex min-w-0 flex-1 items-center gap-1.5 hover:text-accent"><Download className="size-4 shrink-0" /><span className="truncate">{f.name}</span></a>
            <span className="text-[12px] text-muted">{formatBytes(f.size)} · {formatDate(f.uploadedAt)} · {f.by}</span>
            {canEdit && <Button variant="ghost" size="sm" aria-label={`${f.name} verwijderen`} loading={pending} onClick={() => run(() => removeFileAction(f.id))}><Trash2 className="size-4" /></Button>}
          </li>
        ))}
      </ul>
      {canEdit && (storageReady ? (
        <>
          <input ref={ref} type="file" multiple className="sr-only" aria-label="Document kiezen" onChange={(e) => upload(e.target.files)} />
          <Button variant="secondary" size="sm" loading={busy} onClick={() => ref.current?.click()}><FileUp className="size-4" />Document uploaden</Button>
        </>
      ) : <p className="text-[12.5px] text-muted">Uploaden kan zodra de bestandsopslag (S3/R2) is ingesteld.</p>)}
    </div>
  );
}
