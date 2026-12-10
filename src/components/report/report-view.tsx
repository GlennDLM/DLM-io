"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, Info } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand/logo";
import { GroupedBarChart, LineChart } from "@/components/ui/chart";
import { cn } from "@/lib/cn";
import { formatDateLong, formatMinutes } from "@/lib/format";
import { delta, formatValue, goalPercent, type Block } from "@/lib/reports";

export type ReportViewData = {
  title: string; typeLabel: string; clientName: string; periodLabel: string; code?: string; version?: number | null; approvedAt?: string | null;
  blocks: Block[];
};

/**
 * Rapportage zoals de klant hem ziet: live voorbeeld in de bouwer én de online link.
 * Mobiel leesbaar; ontbrekende cijfers heten "Geen gegevens" en worden niet als nul getoond.
 */
export function ReportView({ data, logoUrl, images, highlight, onSelect }: {
  data: ReportViewData; logoUrl?: string | null; images: Record<string, string>;
  highlight?: string | null; onSelect?: (blockId: string) => void;
}) {
  const visible = data.blocks.filter((b) => !b.hidden);
  return (
    <article className="report-view space-y-8 text-[14.5px] leading-relaxed text-text" aria-label={`Rapportage ${data.title}`}>
      {visible.map((b) => (
        <section key={b.id} id={`blok-${b.id}`} onClick={onSelect ? () => onSelect(b.id) : undefined}
          className={cn("scroll-mt-24", onSelect && "cursor-pointer rounded-lg outline-offset-4 hover:outline hover:outline-1 hover:outline-border", highlight === b.id && "outline outline-2 outline-accent")}>
          <BlockView b={b} data={data} logoUrl={logoUrl} images={images} />
          <SourceNote b={b} />
        </section>
      ))}
      {!visible.length && <p className="text-muted">Nog geen inhoud.</p>}
    </article>
  );
}

function SourceNote({ b }: { b: Block }) {
  if (!b.source?.label) return null;
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[11.5px] text-subtle">
      <Info className="mt-0.5 size-3 shrink-0" />
      <span>Bron: {b.source.label}{b.source.period ? ` · Periode: ${b.source.period}` : ""}{b.source.fetchedAt ? ` · Bijgewerkt: ${formatDateLong(b.source.fetchedAt)}` : ""}</span>
    </p>
  );
}

const H2 = ({ children }: { children: React.ReactNode }) => children ? <h2 className="mb-3 text-lg font-semibold tracking-tight">{children}</h2> : null;
const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-subtle">{children}</p>;

function BlockView({ b, data, logoUrl, images }: { b: Block; data: ReportViewData; logoUrl?: string | null; images: Record<string, string> }) {
  switch (b.type) {
    case "cover":
      return (
        <div className="relative overflow-hidden rounded-xl bg-brand-raspberry px-6 py-8 text-brand-linen sm:px-10 sm:py-12">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-peach"><BrandMark className="size-6 text-brand-prussian" /></span>
              <Wordmark className="block w-[110px]" />
            </div>
            {logoUrl && <span className="flex h-14 max-w-[140px] items-center justify-center rounded-lg bg-white px-3 py-2"><img src={logoUrl} alt={`Logo ${data.clientName}`} className="max-h-full max-w-full object-contain" /></span>}
          </div>
          <p className="mt-10 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-peach">{data.typeLabel}</p>
          <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-[34px]">{data.title}</h1>
          <p className="mt-3 text-base">{data.clientName}</p>
          <p className="text-sm text-brand-linen/80">{data.periodLabel}</p>
          {b.data.subtitle && <p className="mt-5 max-w-xl whitespace-pre-wrap text-sm text-brand-linen/90">{b.data.subtitle}</p>}
          {(data.code || data.approvedAt) && <p className="mt-8 text-[11.5px] text-brand-linen/70">{[data.code, data.version ? `versie ${data.version}` : null, data.approvedAt ? `goedgekeurd ${formatDateLong(data.approvedAt)}` : null].filter(Boolean).join(" · ")}</p>}
        </div>
      );
    case "heading":
      return <h2 className="border-l-4 border-accent pl-3 text-xl font-semibold tracking-tight text-accent">{b.title || "Tussenkop"}</h2>;
    case "text":
      return <div><H2>{b.title}</H2>{b.data.text.trim() ? <p className="whitespace-pre-wrap">{b.data.text}</p> : <Empty>Nog geen tekst.</Empty>}</div>;
    case "list": {
      const items = b.data.items.filter((i) => i.trim());
      return <div><H2>{b.title}</H2>{items.length ? <ul className="list-disc space-y-1 pl-5 marker:text-accent">{items.map((it, i) => <li key={i}>{it}</li>)}</ul> : <Empty>Geen punten.</Empty>}</div>;
    }
    case "kpis":
      return (
        <div>
          <H2>{b.title}</H2>
          {b.data.items.length ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {b.data.items.map((k, i) => {
                const d = delta(k.value, k.previous, k.unit);
                const Icon = d?.dir === "up" ? ArrowUpRight : d?.dir === "down" ? ArrowDownRight : ArrowRight;
                return (
                  <div key={i} className="rounded-lg border border-border bg-surface-2/60 p-3.5">
                    <p className="text-[12px] text-muted">{k.label || "Kerncijfer"}</p>
                    <p className={cn("tabular mt-1 font-semibold", k.value == null ? "text-[14px] text-subtle" : "text-[22px] tracking-tight")}>{formatValue(k.value, k.unit)}</p>
                    {d && <p className={cn("mt-1 flex items-center gap-0.5 text-[11.5px]", d.dir === "up" ? "text-success" : d.dir === "down" ? "text-danger" : "text-muted")}><Icon className="size-3" />{d.text} <span className="text-muted">vs. vorige periode</span></p>}
                    {k.target != null && <p className="mt-0.5 text-[11.5px] text-muted">Doel: {formatValue(k.target, k.unit)}</p>}
                  </div>
                );
              })}
            </div>
          ) : <Empty>Geen kerncijfers.</Empty>}
        </div>
      );
    case "line": case "bar": {
      const ok = b.data.labels.length && b.data.series.some((s) => s.values.some((v) => v != null));
      const series = b.data.series.map((s, i) => ({ key: `s${i}`, label: s.label || `Reeks ${i + 1}`, values: b.data.labels.map((_, j) => s.values[j] ?? null) }));
      const fmt = (v: number) => formatValue(v, b.data.unit);
      return (
        <div>
          <H2>{b.title}</H2>
          {!ok ? <Empty>Geen gegevens.</Empty> : b.type === "line"
            ? <LineChart title={b.title || "Grafiek"} labels={b.data.labels} series={series} height={220} format={fmt} />
            : <GroupedBarChart title={b.title || "Grafiek"} labels={b.data.labels} series={series} height={220} format={fmt} />}
        </div>
      );
    }
    case "table":
      return (
        <div>
          <H2>{b.title}</H2>
          {b.data.rows.length ? (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-[13px]">
                {b.data.columns.length > 0 && <thead className="bg-surface-2 text-left"><tr>{b.data.columns.map((c, i) => <th key={i} className="px-3 py-2 font-medium">{c}</th>)}</tr></thead>}
                <tbody>{b.data.rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : <Empty>Geen gegevens.</Empty>}
        </div>
      );
    case "goal": {
      const pct = goalPercent(b.data.current, b.data.target);
      return (
        <div>
          <H2>{b.title}</H2>
          {b.data.label && <p className="mb-2 text-[13.5px]">{b.data.label}</p>}
          <div className="h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100} aria-label={b.data.label || b.title || "Doelstelling"}>
            {pct != null && <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />}
          </div>
          <p className="tabular mt-1.5 text-[13px] text-muted">{pct == null ? "Geen gegevens" : `${formatValue(b.data.current, b.data.unit)} van ${formatValue(b.data.target, b.data.unit)} (${Math.round(pct)}%)`}</p>
        </div>
      );
    }
    case "image": {
      const url = b.data.fileId ? images[b.data.fileId] : null;
      return (
        <figure className="m-0">
          <H2>{b.title}</H2>
          {url ? <img src={url} alt={b.data.caption || b.title || "Afbeelding"} className={cn("max-h-[520px] w-auto max-w-full rounded-lg", b.data.screenshot && "border border-border shadow-sm")} /> : <Empty>Nog geen afbeelding.</Empty>}
          {b.data.caption && <figcaption className="mt-1.5 text-[12.5px] text-muted">{b.data.caption}</figcaption>}
        </figure>
      );
    }
    case "work": {
      const total = b.data.hours.reduce((s, h) => s + h.minutes, 0);
      const empty = !b.data.note.trim() && !b.data.hours.length && !b.data.tasks.length;
      return (
        <div>
          <H2>{b.title}</H2>
          {empty && <Empty>Geen werkzaamheden vastgelegd.</Empty>}
          {b.data.note.trim() && <p className="mb-3 whitespace-pre-wrap">{b.data.note}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {b.data.hours.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold">Uren per soort werk</h3>
                <dl className="divide-y divide-border text-[13px]">
                  {b.data.hours.map((h, i) => <div key={i} className="flex justify-between py-1.5"><dt>{h.label}</dt><dd className="tabular">{formatMinutes(h.minutes)}</dd></div>)}
                  <div className="flex justify-between py-1.5 font-semibold"><dt>Totaal</dt><dd className="tabular">{formatMinutes(total)}</dd></div>
                </dl>
              </div>
            )}
            {b.data.tasks.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold">Afgeronde taken ({b.data.tasks.length})</h3>
                <ul className="space-y-1 text-[13px]">
                  {b.data.tasks.map((t, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0">{t.title}</span><span className="shrink-0 text-muted">{new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(t.date))}</span></li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      );
    }
  }
}
