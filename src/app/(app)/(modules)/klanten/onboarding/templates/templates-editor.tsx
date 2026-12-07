"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { ITEM_KIND, type ItemKind } from "@/lib/onboarding";
import { saveTemplateAction } from "../actions";

type Item = { key: string; title: string; category: string; kind: ItemKind; instructions: string; link: string; required: boolean; blocksProject: boolean };
type T = { id: string | null; name: string; description: string; isActive: boolean; services: string[]; items: Item[] };

let seq = 0;
const input = "h-8 rounded-md border border-border bg-surface px-2 text-[13px]";

function TemplateCard({ t: t0, onSaved }: { t: T; onSaved?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [t, setT] = useState(t0);
  const setItem = (key: string, patch: Partial<Item>) => setT((s) => ({ ...s, items: s.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));
  const move = (i: number, d: number) => setT((s) => { const items = [...s.items]; const j = i + d; if (j < 0 || j >= items.length) return s; [items[i], items[j]] = [items[j], items[i]]; return { ...s, items }; });
  const save = () => start(async () => {
    const r = await saveTemplateAction(t.id, {
      name: t.name, description: t.description || null, isActive: t.isActive,
      items: t.items.map((i) => ({ title: i.title, category: i.category, kind: i.kind, instructions: i.instructions || null, link: i.link || null, required: i.required, blocksProject: i.blocksProject })),
    });
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { onSaved?.(); router.refresh(); }
  });
  return (
    <Card className="p-4" aria-label={`Template ${t.name || "nieuw"}`} role="group">
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Naam template" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} placeholder="Naam" className={`${input} w-56 font-medium`} />
        <input aria-label="Omschrijving template" value={t.description} onChange={(e) => setT({ ...t, description: e.target.value })} placeholder="Omschrijving" className={`${input} min-w-48 flex-1`} />
        <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={t.isActive} onChange={(e) => setT({ ...t, isActive: e.target.checked })} className="size-4 accent-[var(--accent)]" />Actief</label>
      </div>
      {t.services.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Gekoppeld aan: {t.services.join(", ")}</p>}
      <ul className="mt-3 space-y-2">
        {t.items.map((i, n) => (
          <li key={i.key} className="rounded-md border border-border p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label={`Titel onderdeel ${n + 1}`} value={i.title} onChange={(e) => setItem(i.key, { title: e.target.value })} className={`${input} min-w-40 flex-1`} />
              <input aria-label={`Categorie onderdeel ${n + 1}`} value={i.category} onChange={(e) => setItem(i.key, { category: e.target.value })} className={`${input} w-32`} />
              <select aria-label={`Soort onderdeel ${n + 1}`} value={i.kind} onChange={(e) => setItem(i.key, { kind: e.target.value as ItemKind })} className={input}>
                {Object.entries(ITEM_KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <Button type="button" size="sm" variant="ghost" aria-label="Omhoog" onClick={() => move(n, -1)}><ArrowUp className="size-4" /></Button>
              <Button type="button" size="sm" variant="ghost" aria-label="Omlaag" onClick={() => move(n, 1)}><ArrowDown className="size-4" /></Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Onderdeel ${n + 1} verwijderen`} onClick={() => setT((s) => ({ ...s, items: s.items.filter((x) => x.key !== i.key) }))}><Trash2 className="size-4" /></Button>
            </div>
            <textarea aria-label={`Instructie onderdeel ${n + 1}`} value={i.instructions} onChange={(e) => setItem(i.key, { instructions: e.target.value })} rows={2} placeholder="Instructie voor de klant ({email} = ons e-mailadres)"
              className="mt-2 w-full rounded-md border border-border bg-surface px-2 py-1.5 text-[13px]" />
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px]">
              <input aria-label={`Link onderdeel ${n + 1}`} value={i.link} onChange={(e) => setItem(i.key, { link: e.target.value })} placeholder="https:// (optioneel)" className={`${input} min-w-48 flex-1`} />
              <label className="flex items-center gap-1"><input type="checkbox" checked={i.required} onChange={(e) => setItem(i.key, { required: e.target.checked })} className="size-4 accent-[var(--accent)]" />verplicht</label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={i.blocksProject} onChange={(e) => setItem(i.key, { blocksProject: e.target.checked })} className="size-4 accent-[var(--accent)]" />blokkeert project</label>
              {i.blocksProject && <Badge tone="danger">blokkerend</Badge>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap justify-between gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => setT((s) => ({ ...s, items: [...s.items, { key: `n${++seq}`, title: "", category: s.items.at(-1)?.category ?? "Algemeen", kind: "INFO", instructions: "", link: "", required: true, blocksProject: false }] }))}><Plus className="size-4" />Onderdeel</Button>
        <Button type="button" size="sm" loading={pending} onClick={save}>Template opslaan</Button>
      </div>
    </Card>
  );
}

export function TemplatesEditor({ templates }: { templates: T[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      {templates.map((t) => <TemplateCard key={t.id} t={t} />)}
      {adding
        ? <TemplateCard t={{ id: null, name: "", description: "", isActive: true, services: [], items: [] }} onSaved={() => setAdding(false)} />
        : <Button variant="secondary" onClick={() => setAdding(true)}><Plus className="size-4" />Nieuw template</Button>}
    </div>
  );
}
