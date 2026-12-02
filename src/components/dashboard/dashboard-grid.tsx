"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidePanel } from "@/components/ui/modal";
import { usePreferences } from "@/components/layout/preferences";
import { cn } from "@/lib/cn";

export type WidgetDef = { key: string; title: string; description: string; wide?: boolean; node: ReactNode };

/**
 * Persoonlijk dashboard: volgorde en zichtbaarheid per gebruiker (opgeslagen in de voorkeuren).
 * Verplaatsen gaat met knoppen (toegankelijk met toetsenbord en op mobiel).
 */
export function DashboardGrid({ widgets, defaultOrder, defaultHidden }: { widgets: WidgetDef[]; defaultOrder: string[]; defaultHidden: string[] }) {
  const { dashboard, setDashboard } = usePreferences();
  const [open, setOpen] = useState(false);
  const keys = widgets.map((w) => w.key);
  const order = useMemo(() => {
    const saved = (dashboard?.order ?? []).filter((k) => keys.includes(k));
    const base = saved.length ? saved : defaultOrder.filter((k) => keys.includes(k));
    return [...base, ...keys.filter((k) => !base.includes(k))];
  }, [dashboard?.order, keys, defaultOrder]);
  const hidden = new Set(dashboard ? dashboard.hidden : defaultHidden);
  const byKey = new Map(widgets.map((w) => [w.key, w]));
  const visible = order.filter((k) => !hidden.has(k));

  const save = (o: string[], h: Set<string>) => setDashboard({ order: o, hidden: [...h] });
  const move = (k: string, dir: -1 | 1) => {
    const i = order.indexOf(k), j = i + dir;
    if (j < 0 || j >= order.length) return;
    const o = [...order]; [o[i], o[j]] = [o[j], o[i]];
    save(o, hidden);
  };
  const toggle = (k: string) => { const h = new Set(hidden); if (h.has(k)) h.delete(k); else h.add(k); save(order, h); };

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Mijn dashboard</h2>
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}><LayoutGrid className="size-4" />Dashboard aanpassen</Button>
      </div>
      {visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-12 text-center text-sm text-muted">
          Alle widgets zijn verborgen. <button className="text-accent underline" onClick={() => setOpen(true)}>Widgets toevoegen</button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
          {visible.map((k) => {
            const w = byKey.get(k)!;
            return <section key={k} aria-label={w.title} className={cn(w.wide && "lg:col-span-2")}>{w.node}</section>;
          })}
        </div>
      )}
      <SidePanel open={open} onClose={() => setOpen(false)} title="Dashboard aanpassen" description="Kies welke widgets je ziet en in welke volgorde. Dit geldt alleen voor jou."
        footer={<><Button variant="ghost" onClick={() => setDashboard({ order: defaultOrder, hidden: defaultHidden })}><RotateCcw className="size-4" />Standaardindeling</Button><Button onClick={() => setOpen(false)}>Klaar</Button></>}>
        <ul className="space-y-2" aria-label="Widgets">
          {order.map((k, i) => {
            const w = byKey.get(k)!;
            const isHidden = hidden.has(k);
            return (
              <li key={k} className={cn("flex items-center gap-2 rounded-md border border-border p-2.5", isHidden && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{w.title}</p>
                  <p className="truncate text-xs text-muted">{w.description}</p>
                </div>
                <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => move(k, -1)} aria-label={`${w.title} omhoog`}><ArrowUp className="size-4" /></Button>
                <Button variant="ghost" size="sm" disabled={i === order.length - 1} onClick={() => move(k, 1)} aria-label={`${w.title} omlaag`}><ArrowDown className="size-4" /></Button>
                <Button variant={isHidden ? "secondary" : "ghost"} size="sm" onClick={() => toggle(k)} aria-label={`${w.title} ${isHidden ? "tonen" : "verbergen"}`}>
                  {isHidden ? <><Eye className="size-4" />Tonen</> : <EyeOff className="size-4" />}
                </Button>
              </li>
            );
          })}
        </ul>
      </SidePanel>
    </>
  );
}
