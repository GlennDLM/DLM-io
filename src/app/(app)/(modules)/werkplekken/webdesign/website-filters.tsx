"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

type Opt = { value: string; label: string };
const PARAM: Record<string, string> = { status: "status", q: "q", platform: "platform", client: "klant", mine: "mijn" };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function WebsiteFilters({ status, q, platform, client, mine, clients, platforms, statuses }: {
  status: string; q: string; platform: string; client: string; mine: boolean; clients: Opt[]; platforms: Opt[]; statuses: Opt[];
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
  const chips: [string, string][] = [["", "Actueel"], ["bouw", "In aanbouw"], ["LIVE", "Live"], ["alle", "Alle (ook offline)"]];
  return (
    <div className="mb-4 space-y-3">
      <FilterBar>
        {chips.map(([k, l]) => <FilterChip key={k || "actueel"} active={status === k} onClick={() => go({ status: k })}>{l}</FilterChip>)}
        <FilterChip active={mine} onClick={() => go({ mine: mine ? "" : "1" })}>Mijn websites</FilterChip>
      </FilterBar>
      <FilterBar>
        <SearchInput placeholder="Zoek website, klant of label…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-64" aria-label="Websites zoeken" />
        <Select label="Status" value={chips.some(([k]) => k === status) ? "" : status} onChange={(v) => go({ status: v })} options={statuses} />
        {platforms.length > 0 && <Select label="Platform" value={platform} onChange={(v) => go({ platform: v })} options={platforms} />}
        {clients.length > 0 && <Select label="Klant" value={client} onChange={(v) => go({ client: v })} options={clients} />}
      </FilterBar>
    </div>
  );
}
