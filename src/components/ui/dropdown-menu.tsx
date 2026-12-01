"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useDismiss } from "./use-dismiss";

/**
 * Dropdown/popover. `trigger` krijgt de open-status en een toggle; `children`
 * is de inhoud (bijv. <MenuItem>). Toetsenbord: Esc sluit, pijltjes verplaatsen focus.
 */
export function Dropdown({ trigger, children, align = "end", width = "w-60", label }: {
  trigger: (p: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end"; width?: string; label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]),[role="menuitemcheckbox"],[role="menuitemradio"]') ?? []);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next].focus();
  };

  return (
    <div ref={ref} className="relative" onKeyDown={onKeyDown}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div role="menu" aria-label={label}
          className={cn("absolute top-full z-50 mt-1.5 rounded-lg border border-border bg-surface p-1 text-sm shadow-lg", width, align === "end" ? "right-0" : "left-0")}>
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <p className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-wider text-subtle">{children}</p>;
}

export function MenuSeparator() {
  return <div className="my-1 h-px bg-border" role="separator" />;
}

/** Menu-item. Met `disabled` + `hint` toon je eerlijk dat iets nog niet beschikbaar is. */
export function MenuItem({ icon: Icon, children, onSelect, href, external, disabled, hint }: {
  icon?: React.ComponentType<{ className?: string }>; children: ReactNode; onSelect?: () => void;
  href?: string; external?: boolean; disabled?: boolean; hint?: ReactNode;
}) {
  const cls = cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] outline-none",
    disabled ? "cursor-not-allowed text-subtle" : "text-text hover:bg-surface-2 focus:bg-surface-2");
  const content = (
    <>
      {Icon && <Icon className="size-4 shrink-0 text-muted" />}
      <span className="flex-1 truncate">{children}</span>
      {hint && <span className="text-[11px] text-subtle">{hint}</span>}
    </>
  );
  if (href && !disabled)
    return <a role="menuitem" href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} className={cls} onClick={onSelect}>{content}</a>;
  return <button role="menuitem" type="button" aria-disabled={disabled || undefined} className={cls} onClick={disabled ? undefined : onSelect}>{content}</button>;
}
