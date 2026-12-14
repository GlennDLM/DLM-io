"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

type Opt = { value: string; label: string };
const PARAM: Record<string, string> = { kind: "soort", status: "status", q: "q", provider: "leverancier", client: "klant", mine: "mijn", signal: "signaal" };

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Filter op ${label.toLowerCase()}`}
      className={cn("h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", value ? "border-accent/40 text-accent" : "border-border text-muted")}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function HostingFilters({ kind, status, q, provider, client, mine, signal, kinds, statuses, providers, clients }: {
  kind: string; status: string; q: string; provider: string; client: string; mine: boolean; signal: string; kinds: Opt[]; statuses: Opt[]; providers: Opt[]; clients: Opt[];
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
        <FilterChip active={!kind} onClick={() => go({ kind: "" })}>Alles</FilterChip>
        {kinds.map((k) => <FilterChip key={k.value} active={kind === k.value} onClick={() => go({ kind: k.value })}>{k.label}</FilterChip>)}
        <FilterChip active={signal === "verlenging"} onClick={() => go({ signal: signal === "verlenging" ? "" : "verlenging" })}>Verlenging nodig</FilterChip>
        <FilterChip active={signal === "controle"} onClick={() => go({ signal: signal === "controle" ? "" : "controle" })}>SSL/bereikbaarheid</FilterChip>
        <FilterChip active={mine} onClick={() => go({ mine: mine ? "" : "1" })}>Mijn posten</FilterChip>
      </FilterBar>
      <FilterBar>
        <SearchInput placeholder="Zoek domein, pakket, leverancier of klant…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-72" aria-label="Hosting en domeinen zoeken" />
        <Select label="Status (lopend)" value={status} onChange={(v) => go({ status: v })} options={statuses} />
        {providers.length > 0 && <Select label="Leverancier" value={provider} onChange={(v) => go({ provider: v })} options={providers} />}
        <Select label="Klant" value={client} onChange={(v) => go({ client: v })} options={clients} />
      </FilterBar>
    </div>
  );
}
