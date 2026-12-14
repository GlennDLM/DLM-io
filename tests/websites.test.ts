import { test } from "node:test";
import assert from "node:assert/strict";
import { domainOf, maintenanceState, nextMaintenance, parseSitemap, sitemapProgress } from "../src/lib/websites";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date | null) => x?.toISOString().slice(0, 10) ?? null;

test("voortgang sitemap", () => {
  assert.equal(sitemapProgress([]), null);
  assert.equal(sitemapProgress([{ status: "DONE" }, { status: "DONE" }]), 100);
  assert.equal(sitemapProgress([{ status: "TODO" }, { status: "TODO" }]), 0);
  const half = sitemapProgress([{ status: "DONE" }, { status: "TODO" }])!;
  assert.equal(half, 50);
  const mid = sitemapProgress([{ status: "BUILD" }])!;
  assert.ok(mid > 0 && mid < 100);
});

test("volgende onderhoudsdatum", () => {
  assert.equal(nextMaintenance("NONE", d("2026-01-15")), null);
  assert.equal(iso(nextMaintenance("MONTHLY", d("2026-01-15"))), "2026-02-15");
  assert.equal(iso(nextMaintenance("MONTHLY", d("2026-01-31"))), "2026-02-28");
  assert.equal(iso(nextMaintenance("QUARTERLY", d("2026-11-30"))), "2027-02-28");
  assert.equal(iso(nextMaintenance("YEARLY", d("2028-02-29"))), "2029-02-28");
  assert.equal(iso(nextMaintenance("MONTHLY", d("2026-12-10"))), "2027-01-10");
});

test("onderhoudsstatus", () => {
  const today = d("2026-12-14");
  assert.equal(maintenanceState(null, today), "none");
  assert.equal(maintenanceState(d("2026-12-13"), today), "late");
  assert.equal(maintenanceState(d("2026-12-14"), today), "soon");
  assert.equal(maintenanceState("2026-12-21", today), "soon");
  assert.equal(maintenanceState("2026-12-22", today), "ok");
});

test("sitemap plakken", () => {
  assert.deepEqual(parseSitemap("Home\nDiensten\n  Webdesign\n  SEO\n    Lokaal\nContact\n\n"), [
    { title: "Home", depth: 0 }, { title: "Diensten", depth: 0 }, { title: "Webdesign", depth: 1 }, { title: "SEO", depth: 1 }, { title: "Lokaal", depth: 2 }, { title: "Contact", depth: 0 },
  ]);
  assert.deepEqual(parseSitemap("- Home\n- Over\n  - Team\n\tVacatures"), [
    { title: "Home", depth: 0 }, { title: "Over", depth: 0 }, { title: "Team", depth: 1 }, { title: "Vacatures", depth: 1 },
  ]);
  // niet dieper dan één niveau onder de vorige en maximaal drie niveaus
  assert.deepEqual(parseSitemap("      Diep\nA\n  B\n    C\n      D").map((p) => p.depth), [0, 0, 1, 2, 2]);
});

test("domein uit url", () => {
  assert.equal(domainOf("https://www.voorbeeld.nl/pad"), "voorbeeld.nl");
  assert.equal(domainOf("http://shop.voorbeeld.nl"), "shop.voorbeeld.nl");
});
