import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCents, parseEuroToCents, formatDate, formatDateTime, formatMinutes } from "../src/lib/format";

const norm = (s: string) => s.replace(/ | /g, " ");

test("bedragen in euro, Nederlandse notatie", () => {
  assert.equal(norm(formatCents(124950)), "€ 1.249,50");
  assert.equal(norm(formatCents(2485000, { rounded: true })), "€ 24.850");
});

test("euro-invoer naar centen", () => {
  assert.equal(parseEuroToCents("1.249,50"), 124950);
  assert.equal(parseEuroToCents("€ 15"), 1500);
  assert.equal(parseEuroToCents("12,3"), 1230);
  assert.equal(parseEuroToCents("abc"), null);
  assert.equal(parseEuroToCents("1,234"), null);
});

test("datums in Europe/Amsterdam", () => {
  // 31 dec 23:30 UTC = 1 jan 00:30 in Amsterdam (wintertijd)
  assert.equal(formatDate("2025-12-31T23:30:00Z"), "01-01-2026");
  // zomertijd: 22:15 UTC = 00:15 volgende dag
  assert.equal(formatDateTime("2026-07-01T22:15:00Z"), "02-07-2026 00:15");
});

test("minuten naar uren", () => {
  assert.equal(formatMinutes(90), "1:30 u");
  assert.equal(formatMinutes(5), "0:05 u");
});
