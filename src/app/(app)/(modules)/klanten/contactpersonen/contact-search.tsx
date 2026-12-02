"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";

export function ContactSearch({ q, rol, roles }: { q: string; rol: string; roles: { key: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [, start] = useTransition();
  const [text, setText] = useState(q);
  const go = (nq: string, nrol: string) => {
    const p = new URLSearchParams();
    if (nq) p.set("q", nq);
    if (nrol) p.set("rol", nrol);
    start(() => router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(() => go(text, rol), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <div className="mb-4">
      <FilterBar>
        <SearchInput placeholder="Zoek op naam, e-mail, functie of klant…" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} className="w-full sm:w-80" aria-label="Contactpersonen zoeken" />
        <FilterChip active={!rol} onClick={() => go(text, "")}>Iedereen</FilterChip>
        {roles.map((r) => <FilterChip key={r.key} active={rol === r.key} onClick={() => go(text, rol === r.key ? "" : r.key)}>{r.label}</FilterChip>)}
      </FilterBar>
    </div>
  );
}
