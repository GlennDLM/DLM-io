import { test } from "node:test";
import assert from "node:assert/strict";
import { addInterval, checkState, isPublicIp, monthlyCents, normalizeDomain, parseHostingCsv, renewalState } from "../src/lib/hosting";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date | null) => x?.toISOString().slice(0, 10) ?? null;

test("bedrag per maand", () => {
  assert.equal(monthlyCents(1200, "YEARLY"), 100);
  assert.equal(monthlyCents(300, "QUARTERLY"), 100);
  assert.equal(monthlyCents(100, "MONTHLY"), 100);
  assert.equal(monthlyCents(5000, "ONCE"), 0);
  assert.equal(monthlyCents(null, "YEARLY"), 0);
});

test("volgende verlengdatum", () => {
  assert.equal(iso(addInterval(d("2026-03-01"), "YEARLY")), "2027-03-01");
  assert.equal(iso(addInterval(d("2028-02-29"), "YEARLY")), "2029-02-28");
  assert.equal(iso(addInterval(d("2026-01-31"), "MONTHLY")), "2026-02-28");
  assert.equal(iso(addInterval(d("2026-11-30"), "QUARTERLY")), "2027-02-28");
  assert.equal(addInterval(d("2026-01-01"), "ONCE"), null);
});

test("verlengstatus", () => {
  const today = d("2026-12-15");
  assert.equal(renewalState(null, "ACTIVE", 30, today), "none");
  assert.equal(renewalState(d("2026-12-14"), "ACTIVE", 30, today), "overdue");
  assert.equal(renewalState("2027-01-14", "ACTIVE", 30, today), "soon");
  assert.equal(renewalState("2027-01-15", "ACTIVE", 30, today), "ok");
  assert.equal(renewalState(d("2026-12-14"), "ENDED", 30, today), "none");
  assert.equal(renewalState(d("2026-12-20"), "ACTIVE", 0, today), "ok");
});

test("uitkomst controle", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const base = { checkEnabled: true, checkedAt: now, reachable: true, sslValidTo: new Date("2027-03-01T00:00:00Z"), checkError: null };
  assert.equal(checkState({ ...base, checkEnabled: false }, now), "off");
  assert.equal(checkState({ ...base, checkedAt: null }, now), "unchecked");
  assert.equal(checkState(base, now), "ok");
  assert.equal(checkState({ ...base, sslValidTo: new Date("2026-12-30T00:00:00Z") }, now), "warning");
  assert.equal(checkState({ ...base, sslValidTo: new Date("2026-12-01T00:00:00Z") }, now), "error");
  assert.equal(checkState({ ...base, reachable: false }, now), "error");
  assert.equal(checkState({ ...base, checkError: "SSL-certificaat hoort niet bij dit domein" }, now), "error");
  assert.equal(checkState({ ...base, sslValidTo: null }, now), "error");
});

test("domeinnaam normaliseren", () => {
  assert.equal(normalizeDomain("https://www.Voorbeeld.nl/contact?x=1"), "www.voorbeeld.nl");
  assert.equal(normalizeDomain("voorbeeld.nl."), "voorbeeld.nl");
  assert.equal(normalizeDomain("shop.voorbeeld.co.uk:443"), "shop.voorbeeld.co.uk");
  assert.match(normalizeDomain("bakkerij-müller.de")!, /^xn--bakkerij-mller-[a-z0-9]+\.de$/);
  assert.equal(normalizeDomain("localhost"), null);
  assert.equal(normalizeDomain("10.0.0.1"), null);
  assert.equal(normalizeDomain("geen domein"), null);
  assert.equal(normalizeDomain(""), null);
});

test("alleen openbare IP-adressen", () => {
  for (const ip of ["8.8.8.8", "185.31.24.10", "2a00:1450:4001:80b::200e"]) assert.ok(isPublicIp(ip), ip);
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "999.1.1.1"]) {
    assert.ok(!isPublicIp(ip), ip);
  }
  assert.ok(isPublicIp("::ffff:8.8.8.8"));
});

test("CSV-import", () => {
  const r = parseHostingCsv([
    "Soort;Domein;Klant;Leverancier;Verlengdatum;Periode;Inkoop;Verkoop;Automatisch verlengen;Kleur",
    ";https://www.Voorbeeld.nl;Bakkerij;TransIP;01-03-2027;;4,99;15,00;;blauw",
    "hosting;Webhosting Pro;;Antagonist;2027-01-31;maand;5;12,50;nee;",
    "domein;geen domein;;;01-03-2027;jaar;;;;",
    "licentie;Elementor Pro;;;31-02-2027;jaar;;;;",
    "server;Iets;;;01-03-2027;tweejaarlijks;;;;",
    "taart;Iets;;;;;;;;",
    "e-mail;M365;Bakkerij;;01-04-2027;maand;abc;;;",
    ";;;;;;;;;",
  ].join("\n"));
  assert.deepEqual(r.unknown, ["Kleur"]);
  assert.equal(r.rows.length, 2);
  assert.deepEqual(r.rows[0], { line: 2, kind: "DOMAIN", name: "www.voorbeeld.nl", client: "Bakkerij", provider: "TransIP", plan: null, startDate: null, renewalDate: "2027-03-01", interval: "YEARLY", costCents: 499, priceCents: 1500, autoRenew: true, notes: null });
  assert.equal(r.rows[1].kind, "HOSTING");
  assert.equal(r.rows[1].interval, "MONTHLY");
  assert.equal(r.rows[1].autoRenew, false);
  assert.equal(r.rows[1].costCents, 500);
  assert.deepEqual(r.errors.map((e) => e.line), [4, 5, 6, 7, 8]);
  assert.match(r.errors[1].message, /verlengdatum/);
  assert.match(r.errors[2].message, /periode/);
  assert.match(r.errors[3].message, /soort/);
  assert.match(r.errors[4].message, /inkoop/);
  assert.match(parseHostingCsv("klant;soort\nA;domein").errors[0].message, /naam/);
});
