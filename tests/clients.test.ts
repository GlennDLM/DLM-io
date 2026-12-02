import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLIENT_HEALTH, CLIENT_STATUS, csvToRecords, formatClientNumber, healthSignals, matchLabel, normalizeTags, normalizeUrl,
  parseClientNumber, parseCsv, parseCsvDate, toCsv,
} from "../src/lib/clients";

test("klantnummers", () => {
  assert.equal(formatClientNumber(7), "K-0007");
  assert.equal(formatClientNumber(12345), "K-12345");
  assert.equal(parseClientNumber("K-0007"), 7);
  assert.equal(parseClientNumber("k12"), 12);
  assert.equal(parseClientNumber("Bakkerij"), null);
});

test("tags normaliseren", () => {
  assert.deepEqual(normalizeTags(" hosting, Hosting ;  seo  lokaal ,"), ["hosting", "seo lokaal"]);
});

test("website normaliseren, alleen http(s)", () => {
  assert.equal(normalizeUrl("deleomedia.nl"), "https://deleomedia.nl");
  assert.equal(normalizeUrl("http://voorbeeld.nl/pad/"), "http://voorbeeld.nl/pad");
  assert.equal(normalizeUrl("javascript:alert(1)"), null);
  assert.equal(normalizeUrl("localhost"), null);
});

test("CSV: export → import levert dezelfde waarden (puntkomma, quotes, regeleinden)", () => {
  const csv = toCsv([{ name: 'Bakkerij "Noord"; B.V.', city: "Assen", tags: "web; seo", internal: undefined } as never, { name: "Studio Oost", addressLine: "Straat 1\nachterom" }]);
  assert.ok(csv.startsWith("﻿Klantnummer;Bedrijfsnaam"));
  const { records, unknown } = csvToRecords(csv);
  assert.deepEqual(unknown, []);
  assert.equal(records.length, 2);
  assert.equal(records[0].name, 'Bakkerij "Noord"; B.V.');
  assert.equal(records[0].tags, "web; seo");
  assert.equal(records[1].addressLine, "Straat 1\nachterom");
});

test("CSV: formules worden onschadelijk gemaakt en bij import teruggezet", () => {
  const csv = toCsv([{ name: "=HYPERLINK(\"x\")" }]);
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.equal(csvToRecords(csv).records[0].name, '=HYPERLINK("x")');
});

test("CSV: komma-gescheiden met andere kopnamen wordt herkend", () => {
  const { records, unknown } = csvToRecords("Naam,Woonplaats,KvK,Iets anders\r\nFietsplein,Assen,12345678,x\r\n\r\n");
  assert.deepEqual(unknown, ["Iets anders"]);
  assert.deepEqual(records, [{ name: "Fietsplein", city: "Assen", kvkNumber: "12345678" }]);
});

test("CSV-parser: lege regels en tabs", () => {
  assert.deepEqual(parseCsv("a\tb\n\n1\t2"), [["a", "b"], ["1", "2"]]);
});

test("CSV-datums", () => {
  assert.equal(parseCsvDate("31-12-2024")?.toISOString().slice(0, 10), "2024-12-31");
  assert.equal(parseCsvDate("2024-02-30"), null);
  assert.equal(parseCsvDate("gisteren"), null);
});

test("status en gezondheid uit vrije tekst", () => {
  assert.equal(matchLabel("actief", CLIENT_STATUS), "ACTIVE");
  assert.equal(matchLabel("Oud-klant", CLIENT_STATUS), "FORMER");
  assert.equal(matchLabel("risico", CLIENT_HEALTH), "RISK");
  assert.equal(matchLabel("onbekend", CLIENT_STATUS), null);
});

test("gezondheidssignalen tonen de redenen", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const s = healthSignals({ status: "ACTIVE", lastContactAt: new Date("2026-08-01T12:00:00Z"), hasPrimaryContact: false, hasAccountManager: true, now });
  assert.equal(s[0].tone, "danger");
  assert.match(s[0].text, /123 dagen geleden/);
  assert.ok(s.some((x) => x.text === "Geen primaire contactpersoon"));
  const former = healthSignals({ status: "FORMER", lastContactAt: null, hasPrimaryContact: true, hasAccountManager: true, now });
  assert.equal(former[0].tone, "neutral");
});
