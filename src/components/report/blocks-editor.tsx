"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, ChartColumn, ChartLine, Database, Eye, EyeOff, FileSpreadsheet, Gauge, Heading, ImagePlus, LayoutTemplate, List, ListChecks, Plus,
  Table2, Text, Trash2, UserRound, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropdown, MenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import { parseCsv } from "@/lib/clients";
import { formatMinutes } from "@/lib/format";
import { BLOCK_TYPES, UNITS, blockNeedsInput, csvToSeries, emptyBlock, parseNumber, type Block, type BlockType } from "@/lib/reports";

const ICON: Record<BlockType, React.ComponentType<{ className?: string }>> = {
  cover: LayoutTemplate, heading: Heading, text: Text, list: List, kpis: Gauge, line: ChartLine, bar: ChartColumn, table: Table2, goal: Gauge, image: ImagePlus, work: ListChecks,
};
const input = "h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60";
const area = "w-full rounded-md border border-border bg-surface px-2.5 py-2 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60";
const newId = () => Math.random().toString(36).slice(2, 10);

export type EditorFeatures = {
  staff?: { id: string; name: string }[]; // input vragen van collega's
  fill?: (blockId: string) => Promise<Block | null>; // gegevens uit de Workspace
  canFill?: (b: Block) => boolean;
  upload?: (file: File) => Promise<{ fileId: string; url: string | null } | null>;
  images?: Record<string, string>;
  template?: boolean; // sjabloonmodus: geen cijfers, geen afbeeldingen
};

/** Blokken toevoegen, aanpassen, verplaatsen, verbergen en verwijderen (masterplan §18.2). */
export function BlocksEditor({ blocks, onChange, features = {}, readOnly, selected, onSelect }: {
  blocks: Block[]; onChange: (b: Block[]) => void; features?: EditorFeatures; readOnly?: boolean;
  selected?: string | null; onSelect?: (id: string) => void;
}) {
  const update = (id: string, patch: (b: Block) => Block) => onChange(blocks.map((b) => (b.id === id ? patch(b) : b)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= blocks.length) return;
    const next = [...blocks];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = (type: BlockType, at?: number) => {
    const b = emptyBlock(type, newId());
    const next = [...blocks];
    next.splice(at ?? next.length, 0, b);
    onChange(next);
    onSelect?.(b.id);
  };

  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <BlockCard key={b.id} b={b} index={i} count={blocks.length} readOnly={readOnly} features={features} active={selected === b.id}
          onFocus={() => onSelect?.(b.id)}
          onChange={(nb) => update(b.id, () => nb)} onMove={(d) => move(i, d)}
          onDelete={() => onChange(blocks.filter((x) => x.id !== b.id))} />
      ))}
      {!readOnly && <AddBlock onAdd={(t) => add(t)} template={features.template} />}
    </div>
  );
}

function AddBlock({ onAdd, template }: { onAdd: (t: BlockType) => void; template?: boolean }) {
  return (
    <Dropdown align="start" width="w-80" label="Blok toevoegen" trigger={({ toggle }) => (
      <Button variant="secondary" onClick={toggle} className="w-full justify-center border-dashed"><Plus className="size-4" />Blok toevoegen</Button>
    )}>
      {(close: () => void) => (Object.keys(BLOCK_TYPES) as BlockType[]).filter((t) => !(template && t === "image")).map((t) => {
        const Icon = ICON[t];
        return <MenuItem key={t} icon={Icon} hint={BLOCK_TYPES[t].description} onSelect={() => { onAdd(t); close(); }}>{BLOCK_TYPES[t].label}</MenuItem>;
      })}
    </Dropdown>
  );
}

function BlockCard({ b, index, count, readOnly, features, active, onChange, onMove, onDelete, onFocus }: {
  b: Block; index: number; count: number; readOnly?: boolean; features: EditorFeatures; active: boolean;
  onChange: (b: Block) => void; onMove: (d: -1 | 1) => void; onDelete: () => void; onFocus: () => void;
}) {
  const Icon = ICON[b.type];
  const [busy, setBusy] = useState(false);
  const needs = !features.template && blockNeedsInput(b);
  const assignee = features.staff?.find((s) => s.id === b.assigneeId);
  const label = BLOCK_TYPES[b.type].label;
  return (
    <div className={cn("rounded-lg border bg-surface", active ? "border-accent ring-2 ring-ring" : "border-border", b.hidden && "opacity-60")}
      onFocusCapture={onFocus} id={`blok-${b.id}`} role="group" aria-label={`Blok ${index + 1}: ${b.title || label}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Icon className="size-4 shrink-0 text-muted" />
        {b.type === "cover"
          ? <span className="text-[13px] font-medium">Voorblad</span>
          : <input className={cn(input, "h-7 min-w-0 flex-1 border-transparent bg-transparent px-1 font-medium hover:border-border")} value={b.title} disabled={readOnly}
              aria-label={`Titel van blok ${index + 1}`} placeholder={label} onChange={(e) => onChange({ ...b, title: e.target.value })} />}
        {b.type === "cover" && <span className="flex-1" />}
        {needs && <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">Input nodig</span>}
        {assignee && <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] text-accent"><UserRound className="size-3" />{assignee.name}</span>}
        {!readOnly && (
          <div className="flex items-center gap-0.5">
            <IconBtn label="Omhoog" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="size-3.5" /></IconBtn>
            <IconBtn label="Omlaag" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown className="size-3.5" /></IconBtn>
            <IconBtn label={b.hidden ? "Tonen" : "Verbergen voor de klant"} onClick={() => onChange({ ...b, hidden: !b.hidden })}>{b.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</IconBtn>
            <IconBtn label="Blok verwijderen" onClick={onDelete}><Trash2 className="size-3.5" /></IconBtn>
          </div>
        )}
      </div>
      <div className="space-y-3 p-3">
        <Body b={b} onChange={onChange} readOnly={readOnly} features={features} />
        {!readOnly && (features.fill && features.canFill?.(b) || features.staff?.length || b.type !== "cover" && b.type !== "heading" && !features.template) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {features.fill && features.canFill?.(b) && (
              <Button size="sm" variant="secondary" loading={busy} onClick={async () => {
                setBusy(true);
                const nb = await features.fill!(b.id);
                setBusy(false);
                if (nb) onChange(nb);
              }}><Database className="size-3.5" />{b.type === "work" ? "Ophalen uit Workspace" : b.type === "goal" ? "Projectvoortgang ophalen" : "Workspace-cijfers ophalen"}</Button>
            )}
            {features.staff?.length ? (
              <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
                Input van
                <select className={cn(input, "h-7 w-auto")} value={b.assigneeId ?? ""} onChange={(e) => onChange({ ...b, assigneeId: e.target.value || null })} aria-label={`Input vragen voor blok ${index + 1}`}>
                  <option value="">Niemand</option>
                  {features.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            ) : null}
            {b.type !== "cover" && b.type !== "heading" && !features.template && (
              <label className="flex min-w-[12rem] flex-1 items-center gap-1.5 text-[12.5px] text-muted">
                Bron
                <input className={cn(input, "h-7")} value={b.source?.label ?? ""} placeholder="Bijv. Google Analytics (handmatig ingevoerd)" aria-label={`Bron van blok ${index + 1}`}
                  onChange={(e) => onChange({ ...b, source: e.target.value ? { ...(b.source ?? {}), label: e.target.value } : null })} />
              </label>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="rounded p-1.5 text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30">{children}</button>;
}

/** Getalveld dat tijdens het typen tekst bewaart ("1,5"), en leeg = geen gegevens (null). */
function NumberInput({ value, onChange, label, disabled, className }: { value: number | null; onChange: (v: number | null) => void; label: string; disabled?: boolean; className?: string }) {
  const fmt = (v: number | null) => (v == null ? "" : String(v).replace(".", ","));
  const [raw, setRaw] = useState(fmt(value));
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setRaw(fmt(value)); } }, [value]);
  return (
    <input className={cn(input, "tabular text-right", className)} inputMode="decimal" value={raw} disabled={disabled} aria-label={label} placeholder="–"
      onChange={(e) => { setRaw(e.target.value); const n = parseNumber(e.target.value); last.current = n; onChange(n); }} />
  );
}

function UnitSelect({ value, onChange, disabled, label }: { value: string; onChange: (u: "" | "%" | "€" | "min" | "s") => void; disabled?: boolean; label: string }) {
  return (
    <select className={cn(input, "w-auto")} value={value} disabled={disabled} aria-label={label} onChange={(e) => onChange(e.target.value as "")}>
      {Object.entries(UNITS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}

function CsvButton({ onRows, label = "CSV importeren" }: { onRows: (rows: string[][]) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <input ref={ref} type="file" accept=".csv,text/csv,text/plain" className="sr-only" aria-label={label}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setErr(null);
          try {
            if (f.size > 1024 * 1024) throw new Error("Het CSV-bestand is groter dan 1 MB.");
            onRows(parseCsv(await f.text()));
          } catch (x) { setErr(x instanceof Error ? x.message : "Dit bestand kon niet worden gelezen."); }
          if (ref.current) ref.current.value = "";
        }} />
      <Button size="sm" variant="ghost" onClick={() => ref.current?.click()}><FileSpreadsheet className="size-3.5" />{label}</Button>
      {err && <span className="text-xs text-danger" role="alert">{err}</span>}
    </span>
  );
}

function Body({ b, onChange, readOnly, features }: { b: Block; onChange: (b: Block) => void; readOnly?: boolean; features: EditorFeatures }) {
  const ro = readOnly;
  switch (b.type) {
    case "cover":
      return (
        <label className="block text-[12.5px] text-muted">Ondertitel of introductie (optioneel)
          <textarea className={cn(area, "mt-1")} rows={2} disabled={ro} value={b.data.subtitle} onChange={(e) => onChange({ ...b, data: { subtitle: e.target.value } })} />
          <span className="mt-1 block text-[11.5px]">Titel, klant, periode en logo&apos;s komen uit de rapportagegegevens.</span>
        </label>
      );
    case "heading":
      return <p className="text-[12.5px] text-muted">Hoofdstuktitel; pas de tekst hierboven aan.</p>;
    case "text":
      return features.template
        ? <p className="text-[12.5px] text-muted">Tekst wordt per rapportage ingevuld.</p>
        : <textarea className={area} rows={5} disabled={ro} value={b.data.text} aria-label={`Tekst van ${b.title || "tekstblok"}`} placeholder="Schrijf hier de tekst voor de klant…" onChange={(e) => onChange({ ...b, data: { text: e.target.value } })} />;
    case "list":
      return features.template
        ? <p className="text-[12.5px] text-muted">Punten worden per rapportage ingevuld.</p>
        : (
          <label className="block text-[12.5px] text-muted">Eén punt per regel
            <textarea className={cn(area, "mt-1")} rows={4} disabled={ro} value={b.data.items.join("\n")} aria-label={`Punten van ${b.title || "lijst"}`}
              onChange={(e) => onChange({ ...b, data: { items: e.target.value.split("\n").slice(0, 50) } })} />
          </label>
        );
    case "kpis": {
      const items = b.data.items;
      const set = (i: number, patch: Partial<(typeof items)[number]>) => onChange({ ...b, data: { items: items.map((k, j) => (j === i ? { ...k, ...patch } : k)) } });
      return (
        <div className="space-y-2">
          {items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[12.5px]">
                <thead className="text-left text-muted"><tr><th className="pb-1 font-medium">Kerncijfer</th>{!features.template && <><th className="pb-1 text-right font-medium">Deze periode</th><th className="pb-1 text-right font-medium">Vorige periode</th></>}<th className="pb-1 text-right font-medium">Doel</th><th className="pb-1 font-medium">Eenheid</th><th /></tr></thead>
                <tbody>
                  {items.map((k, i) => (
                    <tr key={i}>
                      <td className="py-0.5 pr-1.5"><input className={input} value={k.label} disabled={ro} aria-label={`Naam kerncijfer ${i + 1}`} onChange={(e) => set(i, { label: e.target.value })} /></td>
                      {!features.template && <>
                        <td className="w-28 py-0.5 pr-1.5"><NumberInput value={k.value} disabled={ro} label={`${k.label || "Kerncijfer"} deze periode`} onChange={(v) => set(i, { value: v })} /></td>
                        <td className="w-28 py-0.5 pr-1.5"><NumberInput value={k.previous} disabled={ro} label={`${k.label || "Kerncijfer"} vorige periode`} onChange={(v) => set(i, { previous: v })} /></td>
                      </>}
                      <td className="w-24 py-0.5 pr-1.5"><NumberInput value={k.target} disabled={ro} label={`${k.label || "Kerncijfer"} doel`} onChange={(v) => set(i, { target: v })} /></td>
                      <td className="py-0.5 pr-1.5"><UnitSelect value={k.unit} disabled={ro} label={`Eenheid ${k.label || "kerncijfer"}`} onChange={(u) => set(i, { unit: u })} /></td>
                      <td className="py-0.5">{!ro && <IconBtn label={`Kerncijfer ${i + 1} verwijderen`} onClick={() => onChange({ ...b, data: { items: items.filter((_, j) => j !== i) } })}><X className="size-3.5" /></IconBtn>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!ro && items.length < 12 && <Button size="sm" variant="ghost" onClick={() => onChange({ ...b, data: { items: [...items, { label: "", value: null, previous: null, target: null, unit: "" }] } })}><Plus className="size-3.5" />Kerncijfer</Button>}
          {!features.template && <p className="text-[11.5px] text-muted">Leeg laten = geen gegevens (wordt niet als 0 getoond).</p>}
        </div>
      );
    }
    case "line": case "bar": {
      const { labels, series } = b.data;
      const setData = (d: Partial<typeof b.data>) => onChange({ ...b, data: { ...b.data, ...d } });
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <UnitSelect value={b.data.unit} disabled={ro} label="Eenheid van de grafiek" onChange={(u) => setData({ unit: u })} />
            {!ro && !features.template && <CsvButton onRows={(rows) => { try { setData(csvToSeries(rows)); } catch (e) { alert(e instanceof Error ? e.message : "CSV niet bruikbaar"); } }} />}
          </div>
          {!features.template && (
            <div className="overflow-x-auto">
              <table className="text-[12.5px]">
                <tbody>
                  <tr>
                    <th className="pr-1.5 text-left font-medium text-muted">Periode</th>
                    {labels.map((l, i) => (
                      <td key={i} className="min-w-[84px] pr-1"><div className="flex items-center">
                        <input className={input} value={l} disabled={ro} aria-label={`Label ${i + 1}`} onChange={(e) => setData({ labels: labels.map((x, j) => (j === i ? e.target.value : x)) })} />
                        {!ro && <IconBtn label={`Kolom ${i + 1} verwijderen`} onClick={() => setData({ labels: labels.filter((_, j) => j !== i), series: series.map((s) => ({ ...s, values: s.values.filter((_, j) => j !== i) })) })}><X className="size-3" /></IconBtn>}
                      </div></td>
                    ))}
                    <td>{!ro && labels.length < 36 && <IconBtn label="Kolom toevoegen" onClick={() => setData({ labels: [...labels, ""], series: series.map((s) => ({ ...s, values: [...s.values, null] })) })}><Plus className="size-3.5" /></IconBtn>}</td>
                  </tr>
                  {series.map((s, si) => (
                    <tr key={si}>
                      <th className="pr-1.5 pt-1"><input className={cn(input, "w-32")} value={s.label} disabled={ro} placeholder={`Reeks ${si + 1}`} aria-label={`Naam reeks ${si + 1}`}
                        onChange={(e) => setData({ series: series.map((x, j) => (j === si ? { ...x, label: e.target.value } : x)) })} /></th>
                      {labels.map((_, i) => (
                        <td key={i} className="pr-1 pt-1"><NumberInput value={s.values[i] ?? null} disabled={ro} label={`${s.label || `Reeks ${si + 1}`} ${labels[i] || i + 1}`}
                          onChange={(v) => setData({ series: series.map((x, j) => (j === si ? { ...x, values: labels.map((__, k) => (k === i ? v : x.values[k] ?? null)) } : x)) })} /></td>
                      ))}
                      <td className="pt-1">{!ro && <IconBtn label={`Reeks ${si + 1} verwijderen`} onClick={() => setData({ series: series.filter((_, j) => j !== si) })}><X className="size-3.5" /></IconBtn>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!ro && !features.template && series.length < 3 && <Button size="sm" variant="ghost" onClick={() => setData({ series: [...series, { label: "", values: labels.map(() => null) }] })}><Plus className="size-3.5" />Reeks</Button>}
          {!features.template && <p className="text-[11.5px] text-muted">CSV: eerste kolom de periodes, daarna maximaal 3 kolommen met waarden. Lege cellen blijven leeg.</p>}
        </div>
      );
    }
    case "table": {
      const { columns, rows } = b.data;
      const setData = (d: Partial<typeof b.data>) => onChange({ ...b, data: { ...b.data, ...d } });
      const width = Math.max(columns.length, ...rows.map((r) => r.length), 1);
      return (
        <div className="space-y-2">
          {!ro && !features.template && <CsvButton onRows={(r) => { const [h, ...body] = r; setData({ columns: (h ?? []).slice(0, 12).map((x) => x.slice(0, 80)), rows: body.slice(0, 200).map((x) => x.slice(0, 12).map((c) => c.slice(0, 300))) }); }} />}
          <div className="overflow-x-auto">
            <table className="text-[12.5px]">
              <thead><tr>
                {Array.from({ length: width }, (_, i) => (
                  <th key={i} className="min-w-[110px] pb-1 pr-1"><input className={cn(input, "font-medium")} value={columns[i] ?? ""} disabled={ro} placeholder={`Kolom ${i + 1}`} aria-label={`Kolomkop ${i + 1}`}
                    onChange={(e) => { const c = [...columns]; while (c.length < width) c.push(""); c[i] = e.target.value; setData({ columns: c }); }} /></th>
                ))}
                <th>{!ro && width < 12 && <IconBtn label="Kolom toevoegen" onClick={() => setData({ columns: [...Array.from({ length: width }, (_, i) => columns[i] ?? ""), ""] })}><Plus className="size-3.5" /></IconBtn>}</th>
              </tr></thead>
              {!features.template && <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {Array.from({ length: width }, (_, i) => (
                      <td key={i} className="pr-1 pt-1"><input className={input} value={r[i] ?? ""} disabled={ro} aria-label={`Rij ${ri + 1}, kolom ${i + 1}`}
                        onChange={(e) => setData({ rows: rows.map((x, j) => { if (j !== ri) return x; const y = [...x]; while (y.length < width) y.push(""); y[i] = e.target.value; return y; }) })} /></td>
                    ))}
                    <td className="pt-1">{!ro && <IconBtn label={`Rij ${ri + 1} verwijderen`} onClick={() => setData({ rows: rows.filter((_, j) => j !== ri) })}><X className="size-3.5" /></IconBtn>}</td>
                  </tr>
                ))}
              </tbody>}
            </table>
          </div>
          {!ro && !features.template && rows.length < 200 && <Button size="sm" variant="ghost" onClick={() => setData({ rows: [...rows, Array.from({ length: width }, () => "")] })}><Plus className="size-3.5" />Rij</Button>}
        </div>
      );
    }
    case "goal":
      return (
        <div className="grid gap-2 sm:grid-cols-[1fr_7rem_7rem_auto]">
          <input className={input} value={b.data.label} disabled={ro} placeholder="Omschrijving, bijv. 50 leads per maand" aria-label="Omschrijving doelstelling" onChange={(e) => onChange({ ...b, data: { ...b.data, label: e.target.value } })} />
          {!features.template ? <NumberInput value={b.data.current} disabled={ro} label="Huidige waarde" onChange={(v) => onChange({ ...b, data: { ...b.data, current: v } })} /> : <span />}
          <NumberInput value={b.data.target} disabled={ro} label="Doel" onChange={(v) => onChange({ ...b, data: { ...b.data, target: v } })} />
          <UnitSelect value={b.data.unit} disabled={ro} label="Eenheid doelstelling" onChange={(u) => onChange({ ...b, data: { ...b.data, unit: u } })} />
          {!features.template && <p className="text-[11.5px] text-muted sm:col-span-4">Huidige waarde · doel · eenheid. De voortgangsbalk rekent zelf het percentage uit.</p>}
        </div>
      );
    case "image":
      return <ImageBody b={b} onChange={onChange} readOnly={ro} features={features} />;
    case "work":
      return (
        <div className="space-y-2">
          {!features.template && <textarea className={area} rows={3} disabled={ro} value={b.data.note} placeholder="Toelichting op de werkzaamheden (optioneel)" aria-label="Toelichting werkzaamheden" onChange={(e) => onChange({ ...b, data: { ...b.data, note: e.target.value } })} />}
          {b.data.hours.length > 0 && <p className="text-[12.5px] text-muted">Uren: {b.data.hours.map((h) => `${h.label} ${formatMinutes(h.minutes)}`).join(" · ")}</p>}
          {b.data.tasks.length > 0 && (
            <ul className="max-h-40 space-y-0.5 overflow-y-auto text-[12.5px]" aria-label="Opgehaalde taken">
              {b.data.tasks.map((t, i) => (
                <li key={i} className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">{t.title}</span><span className="text-muted">{t.date}</span>
                  {!ro && <IconBtn label={`Taak ${t.title} weglaten`} onClick={() => onChange({ ...b, data: { ...b.data, tasks: b.data.tasks.filter((_, j) => j !== i) } })}><X className="size-3" /></IconBtn>}</li>
              ))}
            </ul>
          )}
          {!b.data.tasks.length && !b.data.hours.length && !features.template && <p className="text-[12.5px] text-muted">Haal afgeronde taken en uren van deze klant in de periode op, of schrijf alleen een toelichting.</p>}
        </div>
      );
  }
}

function ImageBody({ b, onChange, readOnly, features }: { b: Extract<Block, { type: "image" }>; onChange: (b: Block) => void; readOnly?: boolean; features: EditorFeatures }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (features.template) return <p className="text-[12.5px] text-muted">De afbeelding wordt per rapportage toegevoegd.</p>;
  const url = b.data.fileId ? features.images?.[b.data.fileId] : null;
  return (
    <div className="space-y-2">
      {url && <img src={url} alt="" className="max-h-40 rounded border border-border" />}
      {!readOnly && features.upload && (
        <>
          <input ref={ref} type="file" accept="image/png,image/jpeg" className="sr-only" aria-label="Afbeelding kiezen" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            const r = await features.upload!(f);
            setBusy(false);
            if (ref.current) ref.current.value = "";
            if (r) onChange({ ...b, data: { ...b.data, fileId: r.fileId } });
          }} />
          <Button size="sm" variant="secondary" loading={busy} onClick={() => ref.current?.click()}><ImagePlus className="size-3.5" />{b.data.fileId ? "Andere afbeelding" : "Afbeelding uploaden"}</Button>
        </>
      )}
      {!features.upload && !readOnly && <p className="text-[12.5px] text-muted">Afbeeldingen kunnen zodra de bestandsopslag (S3/R2) is ingesteld.</p>}
      <input className={input} value={b.data.caption} disabled={readOnly} placeholder="Bijschrift (optioneel)" aria-label="Bijschrift" onChange={(e) => onChange({ ...b, data: { ...b.data, caption: e.target.value } })} />
      <label className="flex items-center gap-2 text-[12.5px] text-muted"><input type="checkbox" checked={b.data.screenshot} disabled={readOnly} onChange={(e) => onChange({ ...b, data: { ...b.data, screenshot: e.target.checked } })} />Screenshot (met rand)</label>
      <p className="text-[11.5px] text-muted">PNG of JPG, maximaal 8 MB.</p>
    </div>
  );
}
