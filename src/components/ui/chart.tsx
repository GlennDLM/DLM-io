"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Table2, LineChart as LineIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/**
 * Grafieken volgens de vaste regels van het designsysteem:
 * - maximaal 3 reeksen, kleuren in vaste volgorde (--series-1..3), nooit op rangorde
 * - één y-as, dunne lijnen (2px), staven ≤ 24px met afgeronde top
 * - legenda bij ≥ 2 reeksen, tooltip bij hover, tabelweergave altijd beschikbaar
 * - ontbrekende waarden (null) worden niet als 0 getekend
 */
export type Series = { key: string; label: string; values: (number | null)[] };
const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => n <= x) ?? 10;
  return step * p;
}

/** Meet de werkelijke breedte, zodat tekst in de grafiek altijd op ware grootte staat. */
function useWidth(fallback = 600) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
const tick = (v: number) => (Math.abs(v) >= 10000 ? `${formatNumber(Math.round(v / 1000))}K` : formatNumber(v));

function ChartFrame({ title, labels, series, format, children, height }: {
  title: string; labels: string[]; series: Series[]; format: (v: number) => string; children: React.ReactNode; height: number;
}) {
  const [table, setTable] = useState(false);
  return (
    <figure className="m-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        {series.length > 1 ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-label="Legenda">
            {series.map((s, i) => (
              <li key={s.key} className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full" style={{ background: COLORS[i] }} />{s.label}</li>
            ))}
          </ul>
        ) : <span />}
        <button type="button" onClick={() => setTable((t) => !t)} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] text-muted hover:bg-surface-2 hover:text-text"
          aria-pressed={table}>
          {table ? <LineIcon className="size-3.5" /> : <Table2 className="size-3.5" />}{table ? "Grafiek" : "Tabel"}
        </button>
      </div>
      {table ? (
        <div className="overflow-x-auto" style={{ minHeight: height }}>
          <table className="w-full text-[12.5px]">
            <caption className="sr-only">{title}</caption>
            <thead><tr className="border-b border-border text-left text-muted"><th className="py-1.5 pr-3 font-medium">Periode</th>{series.map((s) => <th key={s.key} className="py-1.5 pr-3 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{labels.map((l, i) => (
              <tr key={l} className="border-b border-border last:border-0"><td className="py-1.5 pr-3">{l}</td>
                {series.map((s) => <td key={s.key} className="py-1.5 pr-3 text-right tabular">{s.values[i] == null ? "–" : format(s.values[i]!)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : children}
      <figcaption className="sr-only">{title}</figcaption>
    </figure>
  );
}

export function LineChart({ title, labels, series, height = 200, format = formatNumber }: {
  title: string; labels: string[]; series: Series[]; height?: number; format?: (v: number) => string;
}) {
  const s = series.slice(0, 3);
  const [hover, setHover] = useState<number | null>(null);
  const clip = useId();
  const [box, W] = useWidth();
  const H = height, L = 40, R = 12, T = 8, B = 22;
  const max = useMemo(() => niceMax(Math.max(0, ...s.flatMap((x) => x.values.filter((v): v is number => v != null)))), [s]);
  const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor((W - L - R) / 44))));
  const x = (i: number) => L + (labels.length <= 1 ? 0 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];

  const path = (vals: (number | null)[]) => {
    let d = "", pen = false;
    vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i)},${y(v)} `; pen = true; });
    return d;
  };

  return (
    <ChartFrame title={title} labels={labels} series={s} format={format} height={H}>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full" role="img" aria-label={title}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            const i = Math.round(((px - L) / (W - L - R)) * (labels.length - 1));
            setHover(Math.max(0, Math.min(labels.length - 1, i)));
          }}>
          <defs><clipPath id={clip}><rect x={L} y={0} width={W - L - R} height={H - B} /></clipPath></defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={L - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="var(--text-subtle)">{tick(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => i % every === 0 && (
            <text key={l} x={x(i)} y={H - 6} textAnchor="middle" fontSize={10.5} fill="var(--text-subtle)">{l}</text>
          ))}
          {s.length === 1 && (() => {
            const pts = s[0].values.map((v, i) => (v == null ? null : [x(i), y(v)] as const)).filter(Boolean) as (readonly [number, number])[];
            return pts.length > 1 ? <path d={`M${pts[0][0]},${y(0)} ${pts.map((p) => `L${p[0]},${p[1]}`).join(" ")} L${pts[pts.length - 1][0]},${y(0)} Z`} fill={COLORS[0]} opacity={0.1} clipPath={`url(#${clip})`} /> : null;
          })()}
          {s.map((ser, si) => <path key={ser.key} d={path(ser.values)} fill="none" stroke={COLORS[si]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--border-strong)" strokeWidth={1} />}
          {hover != null && s.map((ser, si) => ser.values[hover] != null && (
            <circle key={ser.key} cx={x(hover)} cy={y(ser.values[hover]!)} r={4} fill={COLORS[si]} stroke="var(--surface)" strokeWidth={2} />
          ))}
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute top-1 z-10 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > labels.length / 2 ? "calc(-100% - 8px)" : "8px"})` }}>
            <p className="mb-0.5 font-medium text-text">{labels[hover]}</p>
            {s.map((ser, si) => (
              <p key={ser.key} className="flex items-center gap-1.5 whitespace-nowrap text-muted">
                <span className="size-2 rounded-full" style={{ background: COLORS[si] }} />{ser.label}
                <span className="ml-auto pl-3 tabular text-text">{ser.values[hover] == null ? "geen gegevens" : format(ser.values[hover]!)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </ChartFrame>
  );
}

export function BarChart({ title, labels, values, height = 200, format = formatNumber, highlight }: {
  title: string; labels: string[]; values: (number | null)[]; height?: number; format?: (v: number) => string; highlight?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const H = height, L = 40, R = 8, T = 16, B = 22;
  const max = niceMax(Math.max(0, ...values.filter((v): v is number => v != null)));
  const band = (W - L - R) / Math.max(1, labels.length);
  const bw = Math.min(24, band * 0.6);
  const every = band < 30 ? 2 : 1;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const series: Series[] = [{ key: "v", label: title, values }];

  return (
    <ChartFrame title={title} labels={labels} series={series} format={format} height={H}>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          {[0, max / 2, max].map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={L - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="var(--text-subtle)">{tick(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => {
            const v = values[i];
            const cx = L + band * i + band / 2;
            const top = v == null ? y(0) : y(v);
            const h = y(0) - top;
            const r = Math.min(4, h);
            return (
              <g key={l} onMouseEnter={() => setHover(i)}>
                <rect x={L + band * i} y={T} width={band} height={H - T - B} fill="transparent" />
                {v != null && h > 0 && (
                  <path d={`M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z`}
                    fill="var(--series-1)" opacity={hover == null || hover === i ? 1 : 0.55} />
                )}
                {highlight === i && v != null && <text x={cx} y={top - 4} textAnchor="middle" fontSize={10.5} fill="var(--text)">{format(v)}</text>}
                {i % every === 0 && <text x={cx} y={H - 6} textAnchor="middle" fontSize={10.5} fill="var(--text-subtle)">{l}</text>}
              </g>
            );
          })}
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute top-1 z-10 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${((L + band * hover + band / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
            <p className="font-medium text-text">{labels[hover]}</p>
            <p className="tabular text-muted">{values[hover] == null ? "geen gegevens" : format(values[hover]!)}</p>
          </div>
        )}
      </div>
    </ChartFrame>
  );
}

/** Gegroepeerde staven voor 1–3 reeksen (vaste reekskleuren, legenda vanaf 2 reeksen, ontbrekende waarden worden niet getekend). */
export function GroupedBarChart({ title, labels, series, height = 200, format = formatNumber }: {
  title: string; labels: string[]; series: Series[]; height?: number; format?: (v: number) => string;
}) {
  const s = series.slice(0, 3);
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const H = height, L = 40, R = 8, T = 16, B = 22;
  const all = s.flatMap((x) => x.values.filter((v): v is number => v != null));
  const min = Math.min(0, ...all);
  const max = niceMax(Math.max(0, ...all));
  const band = (W - L - R) / Math.max(1, labels.length);
  const bw = Math.min(24, (band * 0.7) / Math.max(1, s.length));
  const every = band < 30 ? Math.ceil(30 / band) : 1;
  const y = (v: number) => T + (H - T - B) * (1 - (v - min) / (max - min || 1));
  return (
    <ChartFrame title={title} labels={labels} series={s} format={format} height={H}>
      <div className="relative" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          {[min, (min + max) / 2, max].map((t, k) => (
            <g key={k}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={L - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="var(--text-subtle)">{tick(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => {
            const x0 = L + band * i + band / 2 - (bw * s.length) / 2;
            return (
              <g key={i} onMouseEnter={() => setHover(i)}>
                <rect x={L + band * i} y={T} width={band} height={H - T - B} fill="transparent" />
                {s.map((ser, si) => {
                  const v = ser.values[i];
                  if (v == null) return null;
                  const top = Math.min(y(v), y(0)), h = Math.abs(y(v) - y(0));
                  return <rect key={ser.key} x={x0 + si * bw + 1} y={top} width={Math.max(1, bw - 2)} height={Math.max(1, h)} rx={Math.min(3, h / 2)} fill={COLORS[si]} opacity={hover == null || hover === i ? 1 : 0.55} />;
                })}
                {i % every === 0 && <text x={L + band * i + band / 2} y={H - 6} textAnchor="middle" fontSize={10.5} fill="var(--text-subtle)">{l}</text>}
              </g>
            );
          })}
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute top-1 z-10 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${((L + band * hover + band / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
            <p className="font-medium text-text">{labels[hover]}</p>
            {s.map((ser) => <p key={ser.key} className="tabular text-muted">{s.length > 1 ? `${ser.label}: ` : ""}{ser.values[hover] == null ? "geen gegevens" : format(ser.values[hover]!)}</p>)}
          </div>
        )}
      </div>
    </ChartFrame>
  );
}

/** Kleine trendlijn voor kerncijfertegels (de-emphasis + laatste punt in accent). */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const W = 80, H = 24, max = Math.max(...values), min = Math.min(...values);
  const x = (i: number) => (i * W) / (values.length - 1);
  const y = (v: number) => H - 2 - ((v - min) / (max - min || 1)) * (H - 4);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-6 w-20", className)} aria-hidden>
      <path d={values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--text-subtle)" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.5} fill="var(--series-1)" />
    </svg>
  );
}
