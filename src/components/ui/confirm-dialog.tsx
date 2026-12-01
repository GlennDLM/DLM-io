"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";

/** Bevestigingsvenster op basis van native <dialog> (toegankelijk, Esc sluit). */
export function ConfirmDialog({ open, title, description, confirmLabel = "Bevestigen", tone = "danger", loading, onConfirm, onCancel }: {
  open: boolean; title: string; description?: ReactNode; confirmLabel?: string; tone?: "danger" | "primary";
  loading?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const tid = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} aria-labelledby={tid} onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40">
      <div className="p-5">
        <h2 id={tid} className="text-[15px] font-semibold">{title}</h2>
        {description && <div className="mt-1.5 text-sm text-muted">{description}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-border bg-surface-2/50 px-5 py-3">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>Annuleren</Button>
        <Button variant={tone} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
