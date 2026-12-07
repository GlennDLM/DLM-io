"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

/** Zoekveld voor lijsten en tabellen. */
export const SearchInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { onClear?: () => void }>(function SearchInput(
  { className, onClear, value, ...rest }, ref,
) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
      <input ref={ref} type="search" value={value} {...rest}
        className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-7 text-[13px] placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden" />
      {onClear && value ? (
        <button type="button" onClick={onClear} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-subtle hover:text-text" aria-label="Zoekopdracht wissen"><X className="size-3.5" /></button>
      ) : null}
    </div>
  );
});

/** Filterknop met teller; actieve filters zijn duidelijk gemarkeerd. */
export function FilterChip({ active, children, onClick, count }: { active?: boolean; children: ReactNode; onClick?: () => void; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[13px] transition-colors",
        active ? "border-accent/40 bg-accent-soft text-accent" : "border-border bg-surface text-muted hover:text-text")}>
      {children}
      {count !== undefined && <span className="tabular text-[11.5px] opacity-80">{count}</span>}
    </button>
  );
}

/** Rij met zoekveld en filters, altijd één regel boven de tabel/grafiek (loopt door op mobiel). */
export function FilterBar({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-1 flex-wrap items-center gap-2">{children}</div>
      {end && <div className="flex items-center gap-2">{end}</div>}
    </div>
  );
}

/** Gesegmenteerde keuze, bijv. Lijst / Kanban / Kalender of periode. */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-border bg-surface-2/60 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn("h-7 rounded px-2.5 text-[12.5px] transition-colors", value === o.value ? "bg-surface font-medium text-text shadow-sm" : "text-muted hover:text-text")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Aan/uit-schakelaar. */
export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span>
        <span className="block text-[13px] text-text">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 box-content h-5 w-9 shrink-0 rounded-full border-0 p-0 transition-colors", checked ? "bg-accent" : "bg-border-strong")}>
        <span className={cn("absolute left-0 top-0.5 size-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
      </button>
    </label>
  );
}

export function Checkbox({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-text">
      <input type="checkbox" className="size-4 rounded border-border accent-[var(--accent)]" {...rest} />
      {label}
    </label>
  );
}
