"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Columns3, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { TASK_KIND, TASK_KIND_KEYS, TASK_PRIORITY, TASK_PRIORITY_KEYS, TASK_STATUS, TASK_STATUS_KEYS } from "@/lib/tasks";
import type { TaskFilters } from "@/server/tasks";

const PARAM: Record<string, string> = { view: "weergave", q: "q", status: "status", priority: "prioriteit", kind: "soort", assignee: "verantwoordelijke", client: "klant", board: "bord", project: "project" };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function TaskFilterBar({ filters, board, people, clients, projects = [], meId, wide }: {
  filters: TaskFilters; board: boolean; people: { value: string; label: string }[]; clients: { value: string; label: string }[]; projects?: { value: string; label: string }[]; meId: string; wide: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [, start] = useTransition();
  const [q, setQ] = useState(filters.q ?? "");
  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(PARAM[k], v); else next.delete(PARAM[k]); }
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  useEffect(() => {
    if ((new URLSearchParams(window.location.search).get("q") ?? "") === q) return;
    const t = setTimeout(() => go({ q }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const views = [
    { key: "mijn", label: "Mijn taken" },
    { key: "betrokken", label: "Betrokken / uitgezet" },
    { key: "alle", label: wide ? "Alle taken" : "Alles binnen bereik" },
    ...(wide ? [{ key: "zonder", label: "Zonder verantwoordelijke" }] : []),
    { key: "herhalend", label: "Terugkerend" },
  ];
  const active = filters.q || filters.priority || filters.kind || filters.assignee || filters.client || filters.project || (filters.status && filters.status !== "open");

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterBar>
          {views.map((v) => <FilterChip key={v.key} active={filters.view === v.key} onClick={() => go({ view: v.key === "mijn" ? "" : v.key })}>{v.label}</FilterChip>)}
        </FilterBar>
        <div className="flex shrink-0 rounded-md border border-border p-0.5" role="group" aria-label="Weergave">
          <button type="button" aria-pressed={!board} onClick={() => go({ board: "" })} className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[13px]", !board ? "bg-surface-2 font-medium text-text" : "text-muted hover:text-text")}><List className="size-4" />Lijst</button>
          <button type="button" aria-pressed={board} onClick={() => go({ board: "1" })} className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[13px]", board ? "bg-surface-2 font-medium text-text" : "text-muted hover:text-text")}><Columns3 className="size-4" />Bord</button>
        </div>
      </div>
      <FilterBar>
        <SearchInput placeholder="Zoek taak, nummer of klant…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-64" aria-label="Taken zoeken" />
        {!board && <Select label="Status" value={filters.status && filters.status !== "open" ? filters.status : ""} onChange={(v) => go({ status: v })}
          options={[{ value: "alle", label: "Alle statussen (ook afgerond)" }, ...TASK_STATUS_KEYS.map((k) => ({ value: k, label: TASK_STATUS[k].label }))]} />}
        <Select label="Prioriteit" value={filters.priority ?? ""} onChange={(v) => go({ priority: v })} options={TASK_PRIORITY_KEYS.map((k) => ({ value: k, label: TASK_PRIORITY[k].label }))} />
        <Select label="Soort werk" value={filters.kind ?? ""} onChange={(v) => go({ kind: v })} options={TASK_KIND_KEYS.map((k) => ({ value: k, label: TASK_KIND[k] }))} />
        {filters.view !== "mijn" && filters.view !== "zonder" && <Select label="Verantwoordelijke" value={filters.assignee ?? ""} onChange={(v) => go({ assignee: v })} options={[...people.filter((p) => p.value === meId).map((p) => ({ ...p, label: `${p.label} (jij)` })), ...people.filter((p) => p.value !== meId)]} />}
        {clients.length > 0 && <Select label="Klant" value={filters.client ?? ""} onChange={(v) => go({ client: v })} options={clients} />}
        {projects.length > 0 && <Select label="Project" value={filters.project ?? ""} onChange={(v) => go({ project: v })} options={projects} />}
        {active && <Button variant="ghost" size="sm" onClick={() => { setQ(""); go({ q: "", status: "", priority: "", kind: "", assignee: "", client: "", project: "" }); }}>Filters wissen</Button>}
      </FilterBar>
    </div>
  );
}
