"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { PROJECT_STATUS, PROJECT_STATUS_KEYS } from "@/lib/projects";

const PARAM: Record<string, string> = { view: "weergave", q: "q", status: "status", client: "klant", lead: "leider" };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function ProjectFilters({ view, q, status, client, lead, clients, people }: {
  view: string; q: string; status: string; client: string; lead: string; clients: { value: string; label: string }[]; people: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [, start] = useTransition();
  const [text, setText] = useState(q);
  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(PARAM[k], v); else next.delete(PARAM[k]); }
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  useEffect(() => {
    if ((new URLSearchParams(window.location.search).get("q") ?? "") === text) return;
    const t = setTimeout(() => go({ q: text }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <div className="mb-4 space-y-3">
      <FilterBar>
        {[["lopend", "Lopend"], ["mijn", "Mijn projecten"], ["afgesloten", "Afgesloten"], ["alle", "Alle"]].map(([k, l]) => (
          <FilterChip key={k} active={view === k} onClick={() => go({ view: k === "lopend" ? "" : k })}>{l}</FilterChip>
        ))}
      </FilterBar>
      <FilterBar>
        <SearchInput placeholder="Zoek project, nummer of klant…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-64" aria-label="Projecten zoeken" />
        <Select label="Status" value={status} onChange={(v) => go({ status: v })} options={PROJECT_STATUS_KEYS.map((k) => ({ value: k, label: PROJECT_STATUS[k].label }))} />
        {clients.length > 0 && <Select label="Klant" value={client} onChange={(v) => go({ client: v })} options={clients} />}
        <Select label="Projectleider" value={lead} onChange={(v) => go({ lead: v })} options={people} />
      </FilterBar>
    </div>
  );
}
