"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, CornerDownLeft } from "lucide-react";
import { ALL_MODULES } from "@/lib/navigation";
import { ICONS, iconFor } from "@/lib/icons";
import { cn } from "@/lib/cn";
import type { SidebarTool } from "./types";

type Result = {
  id: string;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  external?: boolean;
};

/**
 * Universele zoekfunctie (Ctrl/⌘ + K). Doorzoekt onderdelen en tools in de browser,
 * en klanten en contactpersonen via /api/zoeken (server-side, binnen de eigen rechten).
 * Projecten, taken enz. volgen in latere fases.
 *
 * Resultaten zijn echte links (Next.js <Link>), zodat navigatie precies zo werkt
 * als via het menu (incl. prefetch). Enter klikt de geselecteerde link aan.
 */
export function CommandSearch({ tools }: { tools: SidebarTool[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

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

  const allItems = useMemo<Result[]>(() => [
    ...ALL_MODULES.map((m) => ({
      id: m.key, label: m.label, icon: ICONS[m.icon], href: m.href,
      sub: m.status === "beschikbaar" ? m.description : `Gepland in fase ${m.phase}`,
    })),
    ...tools.map((t) => ({
      id: `tool-${t.id}`, label: t.name, icon: iconFor(t.icon), href: t.href, external: t.external,
      sub: `Tool · ${t.external ? new URL(t.url).host : t.description ?? "in de Workspace"}`,
    })),
  ], [tools]);

  // Rangorde: naam begint met zoekterm → naam bevat zoekterm → alleen omschrijving
  const filter = useCallback((raw: string) => {
    const term = raw.trim().toLowerCase();
    if (!term) return allItems;
    const score = (r: Result) => {
      const l = r.label.toLowerCase();
      return l.startsWith(term) ? 0 : l.includes(term) ? 1 : r.sub.toLowerCase().includes(term) ? 2 : 3;
    };
    return allItems.map((r) => [score(r), r] as const).filter(([sc]) => sc < 3).sort((x, y) => x[0] - y[0]).map(([, r]) => r);
  }, [allItems]);

  // Klanten en contactpersonen van de server (met kleine vertraging).
  const [remote, setRemote] = useState<Result[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setRemote([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/zoeken?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((d: { results: { id: string; kind: string; label: string; sub: string; href: string }[] }) =>
          setRemote(d.results.map((x) => ({ ...x, icon: x.kind === "client" ? ICONS.clients : x.kind === "task" ? ICONS.tasks : x.kind === "project" ? ICONS.projects : x.kind === "lead" ? ICONS.sales : x.kind === "quote" ? ICONS.quote : x.kind === "contract" ? ICONS.contract : ICONS.contacts }))))
        .catch(() => {});
    }, 150);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const results = useMemo(() => [...remote, ...filter(q)], [remote, filter, q]);
  const close = () => setOpen(false);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && !e.repeat) {
      e.preventDefault();
      listRef.current?.querySelector<HTMLAnchorElement>(`a[data-idx="${idx}"]`)?.click();
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-md border border-border bg-surface-2/60 px-3 text-[13px] text-subtle hover:border-border-strong">
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Zoeken…</span>
        <kbd className="hidden rounded border border-border bg-surface px-1.5 text-[11px] font-medium text-muted sm:inline">Ctrl K</kbd>
      </button>
      <dialog ref={dialogRef} onClose={close} onClick={(e) => { if (e.target === dialogRef.current) close(); }}
        className="mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-text shadow-2xl backdrop:bg-black/40">
        <div className="flex items-center gap-2 border-b border-border px-3.5">
          <Search className="size-4 text-subtle" aria-hidden />
          <input ref={inputRef} value={q} placeholder="Zoek een klant, project, taak, contactpersoon of onderdeel…" aria-label="Zoeken"
            onChange={(e) => { setQ(e.target.value); setIdx(0); }} onKeyDown={onKeyDown}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle" />
        </div>
        <ul ref={listRef} className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox" aria-label="Zoekresultaten">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Geen resultaten voor “{q}”.</li>}
          {results.map((r, i) => {
            const cls = cn("flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left", i === idx && "bg-surface-2");
            const body = (
              <>
                <r.icon className="size-4 shrink-0 text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-text">{r.label}</span>
                  <span className="block truncate text-xs text-muted">{r.sub}</span>
                </span>
                {i === idx && <CornerDownLeft className="size-3.5 text-subtle" aria-hidden />}
              </>
            );
            return (
              <li key={r.id} role="option" aria-selected={i === idx}>
                {r.external ? (
                  <a href={r.href} target="_blank" rel="noopener noreferrer" data-idx={i} onMouseEnter={() => setIdx(i)} onClick={close} className={cls}>{body}</a>
                ) : (
                  <Link href={r.href} data-idx={i} onMouseEnter={() => setIdx(i)} onClick={close} className={cls}>{body}</Link>
                )}
              </li>
            );
          })}
        </ul>
        <p className="border-t border-border px-3.5 py-2 text-[11.5px] text-subtle">Klanten, contactpersonen, projecten en taken binnen je rechten.</p>
      </dialog>
    </>
  );
}
