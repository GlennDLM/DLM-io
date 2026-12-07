"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ExternalLink, Star, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { iconFor } from "@/lib/icons";
import type { VisibleTool } from "@/server/tools";
import { toggleFavoriteAction } from "./actions";

export function ToolsOverview({ tools }: { tools: VisibleTool[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [favs, setFavs] = useState(() => new Set(tools.filter((t) => t.favorite).map((t) => t.id)));
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const categories = useMemo(() => [...new Set(tools.map((t) => t.category ?? "Overig"))].sort((a, b) => a.localeCompare(b, "nl")), [tools]);
  const list = tools.filter((t) => (!cat || (t.category ?? "Overig") === cat) && `${t.name} ${t.description ?? ""} ${t.category ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const favorites = list.filter((t) => favs.has(t.id));
  const rest = list.filter((t) => !favs.has(t.id));
  const toggle = (t: VisibleTool) => {
    const was = favs.has(t.id);
    setFavs((s) => { const n = new Set(s); if (was) n.delete(t.id); else n.add(t.id); return n; });
    start(async () => {
      const r = await toggleFavoriteAction(t.id);
      if (!r.ok) { setFavs((s) => { const n = new Set(s); if (was) n.add(t.id); else n.delete(t.id); return n; }); toast(r.message, "error"); return; }
      toast(r.message, "success"); router.refresh();
    });
  };
  const tile = (t: VisibleTool) => {
    const Icon = iconFor(t.icon);
    const body = (
      <span className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"><Icon className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 font-medium text-text group-hover:text-accent">{t.name}{t.external && <ExternalLink className="size-3.5 text-subtle" aria-label="opent in nieuw tabblad" />}</span>
          {t.description && <span className="mt-0.5 block text-[13px] text-muted">{t.description}</span>}
          <span className="mt-2 flex flex-wrap gap-1"><Badge>{t.category ?? "Overig"}</Badge>{t.kind === "INTERNAL" ? <Badge tone="accent">In de Workspace</Badge> : t.openMode === "EMBED" ? <Badge tone="web">Geopend in de Workspace</Badge> : <Badge tone="neutral">Externe tool</Badge>}</span>
        </span>
      </span>
    );
    return (
      <li key={t.id}>
        <Card className="relative h-full p-4 transition-colors hover:border-border-strong">
          {t.external
            ? <a href={t.href} target="_blank" rel="noopener noreferrer" className="group block pr-8">{body}</a>
            : <Link href={t.href} className="group block pr-8">{body}</Link>}
          <button type="button" onClick={() => toggle(t)} aria-pressed={favs.has(t.id)} aria-label={favs.has(t.id) ? `${t.name} uit favorieten` : `${t.name} aan favorieten toevoegen`}
            className="absolute right-3 top-3 rounded-md p-1.5 text-subtle hover:bg-surface-2 hover:text-warning">
            <Star className={cn("size-4", favs.has(t.id) && "fill-warning text-warning")} />
          </button>
        </Card>
      </li>
    );
  };
  if (!tools.length) return <Card><EmptyState icon={Wrench} title="Nog geen tools voor jou" description="Beheerders voegen tools toe via Instellingen → Tools." /></Card>;
  return (
    <>
      <div className="mb-4">
        <FilterBar>
          <SearchInput placeholder="Zoek een tool…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-64" aria-label="Tools zoeken" />
          <FilterChip active={!cat} onClick={() => setCat(null)} count={tools.length}>Alles</FilterChip>
          {categories.map((c) => <FilterChip key={c} active={cat === c} onClick={() => setCat(cat === c ? null : c)} count={tools.filter((t) => (t.category ?? "Overig") === c).length}>{c}</FilterChip>)}
        </FilterBar>
      </div>
      {favorites.length > 0 && (
        <section className="mb-6" aria-label="Favorieten">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Favorieten</h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Favoriete tools">{favorites.map(tile)}</ul>
        </section>
      )}
      <section aria-label="Alle tools">
        {favorites.length > 0 && <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Alle tools</h2>}
        {rest.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Tools">{rest.map(tile)}</ul> : list.length === 0 && <Card><EmptyState icon={Wrench} title="Geen tools gevonden" description="Pas je zoekopdracht of categorie aan." /></Card>}
      </section>
    </>
  );
}
