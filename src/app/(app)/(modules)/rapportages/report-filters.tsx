"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

type Opt = { value: string; label: string };
const PARAM: Record<string, string> = { status: "status", q: "q", type: "type", client: "klant", year: "jaar", mine: "mijn" };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function ReportFilters({ status, q, type, client, year, mine, clients, years, types }: {
  status: string; q: string; type: string; client: string; year: string; mine: boolean; clients: Opt[]; years: string[]; types: Opt[];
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
        {[["", "Actueel"], ["open", "In bewerking"], ["AWAITING_INPUT", "Wacht op input"], ["IN_REVIEW", "Ter controle"], ["APPROVED", "Goedgekeurd"], ["SHARED", "Gedeeld"], ["ARCHIVED", "Archief"], ["alle", "Alle"]].map(([k, l]) => (
          <FilterChip key={k || "actueel"} active={status === k} onClick={() => go({ status: k })}>{l}</FilterChip>
        ))}
      </FilterBar>
      <FilterBar>
        <SearchInput placeholder="Zoek titel, nummer of klant…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-64" aria-label="Rapportages zoeken" />
        <Select label="Type" value={type} onChange={(v) => go({ type: v })} options={types} />
        {clients.length > 0 && <Select label="Klant" value={client} onChange={(v) => go({ client: v })} options={clients} />}
        {years.length > 0 && <Select label="Jaar" value={year} onChange={(v) => go({ year: v })} options={years.map((y) => ({ value: y, label: y }))} />}
        <FilterChip active={mine} onClick={() => go({ mine: mine ? "" : "1" })}>Mijn rapportages</FilterChip>
      </FilterBar>
    </div>
  );
}
