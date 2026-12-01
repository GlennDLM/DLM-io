"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, CornerDownLeft } from "lucide-react";
import { ALL_MODULES } from "@/lib/navigation";
import { ICONS, iconFor } from "@/lib/icons";
import { cn } from "@/lib/cn";
import type { SidebarTool } from "./types";

type Result = { id: string; label: string; sub: string; icon: React.ComponentType<{ className?: string }>; go: () => void };

/**
 * Universele zoekfunctie (Ctrl/⌘ + K). In fase 1 doorzoekt hij modules en tools.
 * Vanaf fase 4 worden klanten, projecten, taken enz. toegevoegd via een
 * server-side zoekendpoint dat rechten controleert.
 */
export function CommandSearch({ tools }: { tools: SidebarTool[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); setQ(""); setIdx(0); setTimeout(() => inputRef.current?.focus(), 0); }
    if (!open && d.open) d.close();
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    const mods: Result[] = ALL_MODULES.map((m) => ({
      id: m.key, label: m.label, icon: ICONS[m.icon],
      sub: m.status === "beschikbaar" ? m.description : `Gepland in fase ${m.phase}`,
      go: () => router.push(m.href),
    }));
    const tls: Result[] = tools.map((t) => ({
      id: `tool-${t.id}`, label: t.name, icon: iconFor(t.icon), sub: `Tool · ${new URL(t.url).host}`,
      go: () => window.open(t.url, "_blank", "noopener,noreferrer"),
    }));
    const all = [...mods, ...tls];
    if (!term) return all;
    // Rangorde: naam begint met zoekterm → naam bevat zoekterm → alleen omschrijving
    const score = (r: Result) => {
      const l = r.label.toLowerCase();
      return l.startsWith(term) ? 0 : l.includes(term) ? 1 : r.sub.toLowerCase().includes(term) ? 2 : 3;
    };
    return all.map((r) => [score(r), r] as const).filter(([sc]) => sc < 3).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
  }, [q, tools, router]);

  const choose = (r?: Result) => { if (!r) return; setOpen(false); r.go(); };

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-md border border-border bg-surface-2/60 px-3 text-[13px] text-subtle hover:border-border-strong">
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Zoeken…</span>
        <kbd className="hidden rounded border border-border bg-surface px-1.5 text-[11px] font-medium text-muted sm:inline">Ctrl K</kbd>
      </button>
      <dialog ref={dialogRef} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dialogRef.current) setOpen(false); }}
        className="mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-text shadow-2xl backdrop:bg-black/40">
        <div className="flex items-center gap-2 border-b border-border px-3.5">
          <Search className="size-4 text-subtle" aria-hidden />
          <input ref={inputRef} value={q} placeholder="Zoek een module of tool…" aria-label="Zoeken"
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter") { e.preventDefault(); choose(results[idx]); }
            }}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle" />
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Geen resultaten voor “{q}”.</li>}
          {results.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === idx}>
              <button onMouseEnter={() => setIdx(i)} onClick={() => choose(r)}
                className={cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left", i === idx && "bg-surface-2")}>
                <r.icon className="size-4 shrink-0 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-text">{r.label}</span>
                  <span className="block truncate text-xs text-muted">{r.sub}</span>
                </span>
                {i === idx && <CornerDownLeft className="size-3.5 text-subtle" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-3.5 py-2 text-[11.5px] text-subtle">Klanten, projecten en taken worden doorzoekbaar zodra die modules gebouwd zijn.</p>
      </dialog>
    </>
  );
}
