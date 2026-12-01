"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TabItem = { key: string; label: string; count?: number; content: ReactNode };

/** Toegankelijke tabbladen (pijltjestoetsen, aria). Scrollt horizontaal op mobiel. */
export function Tabs({ items, defaultKey, onChange, className }: { items: TabItem[]; defaultKey?: string; onChange?: (k: string) => void; className?: string }) {
  const [active, setActive] = useState(defaultKey ?? items[0]?.key);
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const select = (k: string) => { setActive(k); onChange?.(k); };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = e.key === "ArrowRight" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    select(items[n].key);
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[n]?.focus();
  };

  return (
    <div className={className}>
      <div ref={listRef} role="tablist" className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1 [scrollbar-width:none]">
        {items.map((t, i) => (
          <button key={t.key} role="tab" id={`${id}-${t.key}`} aria-selected={active === t.key} aria-controls={`${id}-${t.key}-panel`}
            tabIndex={active === t.key ? 0 : -1} onClick={() => select(t.key)} onKeyDown={(e) => onKey(e, i)}
            className={cn("-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-[13px] whitespace-nowrap transition-colors",
              active === t.key ? "border-accent font-medium text-text" : "border-transparent text-muted hover:text-text")}>
            {t.label}
            {t.count !== undefined && <span className="rounded-full bg-surface-2 px-1.5 text-[11px] tabular text-muted">{t.count}</span>}
          </button>
        ))}
      </div>
      {items.map((t) => (
        <div key={t.key} role="tabpanel" id={`${id}-${t.key}-panel`} aria-labelledby={`${id}-${t.key}`} hidden={active !== t.key} className="pt-4">
          {active === t.key && t.content}
        </div>
      ))}
    </div>
  );
}
