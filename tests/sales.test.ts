import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_STAGES, leadCode, lineTotal, parseTiers, parseTiersText, quoteCode, quoteTotals, tierPrice, tiersToText, weighted } from "../src/lib/sales";
import { wrap } from "../src/lib/text-wrap";

test("codes voor leads en offertes", () => {
  assert.equal(leadCode(7), "L-0007");
  assert.equal(quoteCode(12345), "O-12345");
});

test("standaard pipelinefases volgen het masterplan", () => {
  assert.equal(DEFAULT_STAGES.length, 10);
  assert.equal(DEFAULT_STAGES.filter((s) => s.kind === "WON").length, 1);
  assert.equal(DEFAULT_STAGES.filter((s) => s.kind === "LOST").length, 1);
});

test("staffelprijs: hoogste bereikte staffel, anders basisprijs", () => {
  const tiers = [{ fromQty: 10, priceCents: 8500 }, { fromQty: 5, priceCents: 9000 }];
  assert.equal(tierPrice(10000, 1, tiers), 10000);
  assert.equal(tierPrice(10000, 5, tiers), 9000);
  assert.equal(tierPrice(10000, 12, tiers), 8500);
  assert.equal(tierPrice(10000, 12, null), 10000);
});

test("staffels uit tekst en terug", () => {
  const r = parseTiersText("vanaf 10: € 85,00\n5 = 90\n\n");
  assert.ok("tiers" in r);
  assert.deepEqual(r.tiers, [{ fromQty: 5, priceCents: 9000 }, { fromQty: 10, priceCents: 8500 }]);
  assert.equal(tiersToText(r.tiers), "5: 90,00\n10: 85,00");
  assert.ok("error" in parseTiersText("tien stuks voor weinig"));
  assert.deepEqual(parseTiers([{ fromQty: 3, priceCents: 100 }, { fromQty: "x" }, null]), [{ fromQty: 3, priceCents: 100 }]);
});

test("regeltotaal met staffel, aantal met decimalen en korting", () => {
  assert.equal(lineTotal({ quantity: 2.5, unitPriceCents: 9500, vatRate: 21, interval: "ONCE" }), 23750);
  assert.equal(lineTotal({ quantity: 10, unitPriceCents: 10000, tiers: [{ fromQty: 10, priceCents: 8000 }], discountPercent: 10, vatRate: 21, interval: "ONCE" }), 72000);
});

test("totalen per frequentie, btw per tarief en optionele regels", () => {
  const t = quoteTotals([
    { quantity: 1, unitPriceCents: 100000, vatRate: 21, interval: "ONCE" },
    { quantity: 1, unitPriceCents: 10000, vatRate: 9, interval: "ONCE" },
    { quantity: 1, unitPriceCents: 5000, vatRate: 21, interval: "MONTHLY" },
    { quantity: 1, unitPriceCents: 20000, vatRate: 21, interval: "QUARTERLY" },
    { quantity: 1, unitPriceCents: 30000, vatRate: 21, interval: "ONCE", optional: true, selected: false },
    { quantity: 1, unitPriceCents: 12000, vatRate: 21, interval: "YEARLY", optional: true, selected: true },
  ]);
  assert.equal(t.ONCE.subtotal, 110000);
  assert.deepEqual(t.ONCE.vatByRate, { 21: 100000, 9: 10000 });
  assert.equal(t.ONCE.vat, 21000 + 900);
  assert.equal(t.ONCE.total, 131900);
  assert.equal(t.MONTHLY.total, 6050);
  assert.equal(t.optionalCents, 30000);
  assert.equal(t.YEARLY.subtotal, 12000);
  assert.equal(t.firstYearCents, 110000 + 5000 * 12 + 20000 * 4 + 12000);
});

test("gewogen waarde", () => {
  assert.equal(weighted(100000, 40), 40000);
  assert.equal(weighted(null, 40), 0);
});

test("tekst opbreken voor de PDF", () => {
  const font = { widthOfTextAtSize: (t: string, s: number) => t.length * s * 0.5 };
  // breedte 50 bij grootte 10 → max 10 tekens per regel
  assert.deepEqual(wrap("een twee drie vier", font, 10, 50), ["een twee", "drie vier"]);
  assert.deepEqual(wrap("a\n\nb", font, 10, 50), ["a", "", "b"]);
  assert.deepEqual(wrap("https://voorbeeld.nl/x", font, 10, 50), ["https://vo", "orbeeld.nl", "/x"]);
});
