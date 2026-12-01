"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

/** Basis voor modals en zijpanelen: native <dialog>, focusbeheer en Esc gratis. */
function useDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, description, children, footer, size = "md" }: {
  open: boolean; onClose: () => void; title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg";
}) {
  const ref = useDialog(open);
  const tid = useId();
  const w = { sm: "28rem", md: "36rem", lg: "48rem" }[size];
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby={tid} style={{ width: `min(${w}, calc(100vw - 2rem))` }}
      className="m-auto max-h-[calc(100vh-4rem)] rounded-lg border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 id={tid} className="text-[15px] font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
        </div>
        <button onClick={onClose} className="rounded-md p-1 text-subtle hover:bg-surface-2 hover:text-text" aria-label="Sluiten"><X className="size-4" /></button>
      </div>
      <div className="px-5 py-4">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-border bg-surface-2/50 px-5 py-3">{footer}</div>}
    </dialog>
  );
}

/** Zijpaneel (rechts), bijv. voor snel bewerken zonder de pagina te verlaten. */
export function SidePanel({ open, onClose, title, description, children, footer, className }: {
  open: boolean; onClose: () => void; title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode; className?: string;
}) {
  const ref = useDialog(open);
  const tid = useId();
  return (
    <dialog ref={ref} aria-labelledby={tid} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn("fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-[min(30rem,100vw)] border-l border-border bg-surface p-0 text-text shadow-2xl backdrop:bg-black/30", className)}>
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 id={tid} className="text-[15px] font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-subtle hover:bg-surface-2 hover:text-text" aria-label="Paneel sluiten"><X className="size-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
      </div>
    </dialog>
  );
}
