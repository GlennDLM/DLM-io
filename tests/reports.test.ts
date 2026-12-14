import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_REPORT_TEMPLATES, blockNeedsInput, blocksFromTemplate, blocksSchema, csvToSeries, delta, emptyBlock, formatValue, goalPercent, isLocked,
  nextPeriod, parseNumber, periodBounds, periodLabel, previousPeriod, reportCode, stripForTemplate, type Block,
} from "../src/lib/reports";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
let n = 0;
const id = () => `b${++n}`;

test("rapportagecode", () => { assert.equal(reportCode(7), "R-0007"); });

test("getallen in Nederlandse en Engelse notatie", () => {
  assert.equal(parseNumber("1.250"), 1250);
  assert.equal(parseNumber("1.234,5"), 1234.5);
  assert.equal(parseNumber("1,234.5"), 1234.5);
  assert.equal(parseNumber("2,5"), 2.5);
  assert.equal(parseNumber("12%"), 12);
  assert.equal(parseNumber("€ 30"), 30);
  assert.equal(parseNumber("−4"), -4);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("–"), null);
  assert.equal(parseNumber("abc"), null);
});

test("ontbrekende waarden zijn nooit 0", () => {
  assert.equal(formatValue(null), "Geen gegevens");
  assert.equal(formatValue(0), "0");
  assert.equal(formatValue(2.5, "%"), "2,5%");
  assert.match(formatValue(1500, "€"), /€\s?1\.500/);
});

test("verschil met vorige periode", () => {
  assert.deepEqual(delta(1250, 1000), { text: "+25%", dir: "up" });
  assert.equal(delta(800, 1000)?.dir, "down");
  assert.equal(delta(null, 1000), null);
  assert.equal(delta(5, null), null);
  assert.equal(delta(5, 0), null);
  assert.equal(delta(3, 2, "%")?.text, "+1 procentpunt");
  assert.equal(goalPercent(50, 200), 25);
  assert.equal(goalPercent(300, 200), 100);
  assert.equal(goalPercent(null, 200), null);
});

test("periodes", () => {
  assert.equal(periodLabel("2026-11-01", "2026-11-30"), "november 2026");
  assert.equal(periodLabel("2026-10-01", "2026-12-31"), "Q4 2026");
  assert.equal(periodLabel("2026-01-01", "2026-12-31"), "2026");
  assert.match(periodLabel("2026-11-05", "2026-12-15"), /5 nov.* – 15 dec.* 2026/);
  const m = periodBounds("MONTHLY", d("2028-02-14"));
  assert.deepEqual([iso(m.start), iso(m.end)], ["2028-02-01", "2028-02-29"]);
  const q = periodBounds("QUARTERLY", d("2026-12-10"));
  assert.deepEqual([iso(q.start), iso(q.end)], ["2026-10-01", "2026-12-31"]);
  const p = previousPeriod("MONTHLY", d("2026-01-01"));
  assert.deepEqual([iso(p.start), iso(p.end)], ["2025-12-01", "2025-12-31"]);
  assert.equal(iso(nextPeriod("QUARTERLY", d("2026-10-01"))), "2027-01-01");
});

test("CSV naar grafiek: labels, max. 3 reeksen, lege cellen blijven leeg", () => {
  const r = csvToSeries([["Week", "A", "B", "C", "D"], ["1", "10", "", "1,5", "9"], ["2", "12", "3", "2", "9"]]);
  assert.deepEqual(r.labels, ["1", "2"]);
  assert.equal(r.series.length, 3);
  assert.deepEqual(r.series[1].values, [null, 3]);
  assert.deepEqual(r.series[2].values, [1.5, 2]);
  assert.throws(() => csvToSeries([["Week"]]));
});

test("welke blokken nog input nodig hebben", () => {
  const text = emptyBlock("text", id());
  assert.equal(blockNeedsInput(text), true);
  assert.equal(blockNeedsInput({ ...text, hidden: true }), false);
  assert.equal(blockNeedsInput(emptyBlock("cover", id())), false);
  const k = emptyBlock("kpis", id()) as Extract<Block, { type: "kpis" }>;
  k.data.items = [{ label: "Bezoekers", value: 10, previous: null, target: null, unit: "" }];
  assert.equal(blockNeedsInput(k), false);
});

test("standaardsjablonen zijn geldig en sjabloon bewaren wist ingevulde inhoud", () => {
  assert.equal(DEFAULT_REPORT_TEMPLATES.length, 6);
  for (const t of DEFAULT_REPORT_TEMPLATES) assert.ok(blocksSchema.safeParse(blocksFromTemplate(t.blocks, id)).success, t.name);
  const blocks = blocksFromTemplate(DEFAULT_REPORT_TEMPLATES[0].blocks, id);
  const k = blocks.find((b) => b.type === "kpis") as Extract<Block, { type: "kpis" }>;
  k.data.items[0].value = 99;
  const t = blocks.find((b) => b.type === "text") as Extract<Block, { type: "text" }>;
  t.data.text = "Geheim";
  const stripped = stripForTemplate(blocks);
  const sk = stripped.find((b) => b.type === "kpis") as Extract<Block, { type: "kpis" }>;
  assert.equal(sk.data.items[0].value, null);
  assert.equal(sk.data.items[0].label, "Bezoekers");
  assert.equal((stripped.find((b) => b.type === "text") as Extract<Block, { type: "text" }>).data.text, "");
});

test("goedgekeurd, gedeeld en archief liggen vast", () => {
  assert.equal(isLocked("APPROVED"), true);
  assert.equal(isLocked("SHARED"), true);
  assert.equal(isLocked("ARCHIVED"), true);
  assert.equal(isLocked("IN_REVIEW"), false);
});
