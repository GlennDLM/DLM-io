"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { QUOTE_STATUS } from "@/lib/sales";

export function QuoteFilters() {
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
  return (
    <div className="mb-4">
      <FilterBar>
        <SearchInput placeholder="Zoek titel, klant of O-nummer…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-64" aria-label="Offertes zoeken" />
        <FilterChip active={!status} onClick={() => go({ status: "" })}>Alle</FilterChip>
        {Object.entries(QUOTE_STATUS).map(([k, v]) => <FilterChip key={k} active={status === k} onClick={() => go({ status: status === k ? "" : k })}>{v.label}</FilterChip>)}
      </FilterBar>
    </div>
  );
}
