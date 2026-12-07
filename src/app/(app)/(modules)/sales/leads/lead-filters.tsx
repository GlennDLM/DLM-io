"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

type Opt = { value: string; label: string };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function LeadFilters({ stages, staff }: { stages: Opt[]; staff: Opt[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [, start] = useTransition();
  const [text, setText] = useState(sp.get("q") ?? "");
  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  useEffect(() => {
    if ((new URLSearchParams(window.location.search).get("q") ?? "") === text) return;
    const t = setTimeout(() => go({ q: text }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const status = sp.get("status") ?? "";
  const van = sp.get("van") ?? "";
  return (
    <div className="mb-4 space-y-3">
      <FilterBar>
        <FilterChip active={status === ""} onClick={() => go({ status: "" })}>Open</FilterChip>
        <FilterChip active={status === "afgerond"} onClick={() => go({ status: "afgerond" })}>Afgerond</FilterChip>
        <FilterChip active={van === "mij"} onClick={() => go({ van: van === "mij" ? "" : "mij" })}>Van mij</FilterChip>
      </FilterBar>
      <FilterBar>
        <SearchInput placeholder="Zoek op naam, bedrijf of L-nummer…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-72" aria-label="Leads zoeken" />
        <Select label="Soort" value={sp.get("soort") ?? ""} onChange={(v) => go({ soort: v })} options={[{ value: "LEAD", label: "Leads" }, { value: "OPPORTUNITY", label: "Kansen bij klanten" }]} />
        <Select label="Fase" value={sp.get("fase") ?? ""} onChange={(v) => go({ fase: v })} options={stages} />
        {staff.length > 0 && <Select label="Verantwoordelijke" value={van && van !== "mij" ? van : ""} onChange={(v) => go({ van: v })} options={staff} />}
      </FilterBar>
    </div>
  );
}
