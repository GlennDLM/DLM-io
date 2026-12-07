"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { CheckCircle2, ExternalLink, FileUp, Paperclip, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";
import { ITEM_KIND, ITEM_STATUS, type ItemKind, type ItemStatus } from "@/lib/onboarding";
import { deliverAction, finishIntakeUploadAction, removeIntakeFileAction, startIntakeUploadAction } from "./actions";

type Item = { id: string; title: string; kind: ItemKind; instructions: string; link: string | null; required: boolean; status: ItemStatus; answer: string | null; reviewNote: string | null; files: { id: string; name: string; size: number }[] };

/** Eén onderdeel van de intake. Zonder toasts: meldingen staan bij het onderdeel zelf (publieke pagina). */
export function IntakeItem({ token, item, uploads }: { token: string; item: Item; uploads: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [answer, setAnswer] = useState(item.answer ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const locked = item.status === "APPROVED" || item.status === "DELIVERED";
  const st = ITEM_STATUS[item.status];

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true); setMsg(null);
    try {
      for (const file of [...list]) {
        const s = await startIntakeUploadAction(token, item.id, { name: file.name, size: file.size, type: file.type });
        if (!s.ok || !s.data) { setMsg({ ok: false, text: s.message }); continue; }
        const r = await fetch(s.data.url, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
        if (!r.ok) { setMsg({ ok: false, text: `Upload van ${file.name} mislukt. Probeer het opnieuw.` }); continue; }
        const f = await finishIntakeUploadAction(token, s.data.fileId);
        if (!f.ok) setMsg({ ok: false, text: f.message });
      }
      router.refresh();
    } catch { setMsg({ ok: false, text: "Upload mislukt. Controleer je verbinding en probeer het opnieuw." }); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  };

  return (
    <div className="rounded-lg border border-border p-4" aria-label={item.title} role="group">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[14.5px] font-medium">{item.title}{!item.required && <span className="ml-2 text-[12px] font-normal text-muted">optioneel</span>}</h3>
          <p className="text-[12px] text-muted">{ITEM_KIND[item.kind]}</p>
        </div>
        <Badge tone={item.status === "REQUESTED" || item.status === "OPEN" ? "neutral" : st.tone}>{item.status === "REQUESTED" || item.status === "OPEN" ? "Nog aan te leveren" : item.status === "DELIVERED" ? "Wordt gecontroleerd" : st.label}</Badge>
      </div>
      {item.instructions && <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed">{item.instructions}</p>}
      {item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] text-accent hover:underline">Openen<ExternalLink className="size-3.5" /></a>}
      {item.status === "REJECTED" && item.reviewNote && <p className="mt-2 rounded-md bg-danger/10 px-3 py-2 text-[13px] text-danger">Nog nodig: {item.reviewNote}</p>}
      {item.status === "APPROVED"
        ? <p className="mt-2 flex items-center gap-1.5 text-[13px] text-success"><CheckCircle2 className="size-4" />Ontvangen en gecontroleerd. Bedankt!</p>
        : (
          <div className="mt-3 space-y-2">
            {item.files.length > 0 && (
              <ul className="space-y-1 text-[13px]">
                {item.files.map((f) => (
                  <li key={f.id} className="flex items-center gap-2"><Paperclip className="size-3.5 text-muted" /><span className="truncate">{f.name}</span><span className="text-[12px] text-muted">{formatBytes(f.size)}</span>
                    {!locked && <button type="button" aria-label={`${f.name} verwijderen`} className="text-muted hover:text-danger" onClick={() => start(async () => { const r = await removeIntakeFileAction(token, f.id); if (!r.ok) setMsg({ ok: false, text: r.message }); router.refresh(); })}><X className="size-3.5" /></button>}
                  </li>
                ))}
              </ul>
            )}
            {!locked && (
              <>
                <label className="block text-[13px]">
                  <span className="mb-1 block text-muted">{item.kind === "UPLOAD" ? "Toelichting (optioneel)" : item.kind === "ACCESS" ? "Laat weten wanneer de toegang is verleend, of noem accountnaam of ID" : "Je antwoord"}</span>
                  <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={item.kind === "QUESTION" ? 5 : 3} maxLength={5000}
                    className="w-full rounded-md border border-border bg-surface px-3 py-2 text-[14px]" />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {(item.kind === "UPLOAD" || item.files.length > 0) && uploads && (
                    <>
                      <input ref={ref} type="file" multiple className="sr-only" aria-label={`Bestanden kiezen voor ${item.title}`} onChange={(e) => upload(e.target.files)} />
                      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => ref.current?.click()}><FileUp className="size-4" />Bestanden uploaden</Button>
                    </>
                  )}
                  {item.kind === "UPLOAD" && !uploads && <span className="text-[12.5px] text-muted">Uploaden is nu niet mogelijk; stuur de bestanden per e-mail.</span>}
                  <Button type="button" size="sm" loading={pending} onClick={() => start(async () => {
                    const r = await deliverAction(token, item.id, answer);
                    setMsg({ ok: r.ok, text: r.message });
                    if (r.ok) router.refresh();
                  })}>{item.status === "REJECTED" ? "Opnieuw aanleveren" : item.kind === "ACCESS" ? "Toegang verleend" : "Aanleveren"}</Button>
                </div>
              </>
            )}
            {item.status === "DELIVERED" && <p className="text-[13px] text-muted">Aangeleverd{item.answer ? `: “${item.answer.slice(0, 200)}${item.answer.length > 200 ? "…" : ""}”` : ""}. We laten het weten als er nog iets nodig is.</p>}
          </div>
        )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-[13px] ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
