import { test } from "node:test";
import assert from "node:assert/strict";
import { companySettingsSchema, toolSchema } from "../src/app/(app)/(modules)/instellingen/schema";

const base = { companyName: "De Leo Media", legalName: "", kvkNumber: "", vatNumber: "", email: "", phone: "", website: "", addressLine: "", postalCode: "", city: "", defaultVatRate: "21", defaultWeeklyHours: "40" };

test("geldige bedrijfsgegevens; lege velden worden null", () => {
  const r = companySettingsSchema.safeParse(base);
  assert.ok(r.success);
  assert.equal(r.data.kvkNumber, null);
  assert.equal(r.data.defaultVatRate, 21);
});

test("ongeldige KvK, btw, postcode en btw-tarief worden geweigerd", () => {
  const r = companySettingsSchema.safeParse({ ...base, kvkNumber: "123", vatNumber: "NL12", postalCode: "12345", defaultVatRate: "19" });
  assert.ok(!r.success);
  const paths = r.error.issues.map((i) => i.path[0]);
  for (const p of ["kvkNumber", "vatNumber", "postalCode", "defaultVatRate"]) assert.ok(paths.includes(p), p);
});

test("tools accepteren alleen https-links", () => {
  assert.ok(toolSchema.safeParse({ name: "QR", url: "https://qr.deleomedia.nl", description: "", icon: "qr", sortOrder: "0", isActive: "on" }).success);
  assert.ok(!toolSchema.safeParse({ name: "QR", url: "http://qr.deleomedia.nl", description: "", icon: "qr", sortOrder: "0" }).success);
  assert.ok(!toolSchema.safeParse({ name: "QR", url: "javascript:alert(1)", description: "", icon: "qr", sortOrder: "0" }).success);
});
