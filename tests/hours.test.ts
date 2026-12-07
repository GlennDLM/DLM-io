import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LOOSE_DECISIONS, capacity, dayDate, eventDays, formatHM, formatHours, invoiceLines, isoWeek, lineCents, parseDuration, timerMinutes, weekStart,
} from "../src/lib/hours";

test("uren invoeren in verschillende notaties", () => {
  assert.equal(parseDuration("1,5"), 90);
  assert.equal(parseDuration("1.25"), 75);
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseDuration("45m"), 45);
  assert.equal(parseDuration("2u"), 120);
  assert.equal(parseDuration("2u15"), 135);
  assert.equal(parseDuration("abc"), null);
  assert.equal(parseDuration(""), null);
  assert.equal(formatHM(135), "2:15");
  assert.equal(formatHours(90), "1,5");
});

test("timer rondt naar boven af op hele minuten", () => {
  const start = new Date("2026-12-07T09:00:00Z");
  assert.equal(timerMinutes(start, new Date("2026-12-07T09:00:20Z")), 1);
  assert.equal(timerMinutes(start, new Date("2026-12-07T10:30:01Z")), 91);
});

test("weken: maandag en ISO-weeknummer", () => {
  assert.equal(weekStart(dayDate("2026-12-06")).toISOString().slice(0, 10), "2026-11-30"); // zondag → maandag ervoor
  assert.equal(isoWeek(dayDate("2026-12-07")), 50);
  assert.equal(isoWeek(dayDate("2027-01-01")), 53);
});

test("capaciteit: contracturen over werkdagen, minus verlof, belasting", () => {
  const c = capacity({ weeklyMinutes: 32 * 60, workDays: [1, 2, 3, 4], from: dayDate("2026-12-07"), days: 7, absentDays: new Set(["2026-12-08"]), plannedMinutes: 30 * 60 });
  assert.equal(c.available, 24 * 60);   // 4 dagen × 8 uur, 1 dag verlof
  assert.equal(c.absentDays, 1);
  assert.equal(c.state, "over");        // 30 van 24 uur gepland
  const free = capacity({ weeklyMinutes: 40 * 60, workDays: [], from: dayDate("2026-12-07"), days: 7, absentDays: new Set(), plannedMinutes: 10 * 60 });
  assert.equal(free.available, 40 * 60);
  assert.equal(free.load, 25);
});

test("agenda: dagen die een item beslaat (meerdaags verlof en avondafspraak)", () => {
  assert.deepEqual(eventDays(new Date("2026-12-21T00:00:00Z"), new Date("2026-12-23T00:00:00Z"), true), ["2026-12-21", "2026-12-22", "2026-12-23"]);
  // 23:30 Amsterdam (22:30 UTC) tot 00:30 → twee kalenderdagen
  assert.deepEqual(eventDays(new Date("2026-12-07T22:30:00Z"), new Date("2026-12-07T23:30:00Z"), false), ["2026-12-07", "2026-12-08"]);
});

test("facturatie: per tarief apart berekend, korting toegepast", () => {
  assert.equal(lineCents(90, 9500), 14250);
  assert.equal(lineCents(60, 10000, 10), 9000);
  const r = invoiceLines([
    { minutes: 90, rateCents: 9500, discountPercent: null, rateName: "Standaard" },
    { minutes: 30, rateCents: 9500, discountPercent: null, rateName: "Standaard" },
    { minutes: 60, rateCents: 12000, discountPercent: 0, rateName: "Drone" },
  ]);
  assert.equal(r.lines.length, 2);
  assert.equal(r.totalMinutes, 180);
  assert.equal(r.totalCents, 19000 + 12000);
});

test("losse uren: gefactureerde uren kunnen niet meer van status wisselen", () => {
  assert.deepEqual(LOOSE_DECISIONS.INVOICED, []);
  assert.deepEqual(LOOSE_DECISIONS.READY_TO_INVOICE, []);
  assert.ok(LOOSE_DECISIONS.SUBMITTED.includes("INFO_NEEDED"));
});
