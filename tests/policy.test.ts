import { test } from "node:test";
import assert from "node:assert/strict";
import { accessWindowOpen, isLocked, passwordSchema } from "../src/server/auth/policy";

test("tijdelijke toegang: start- en einddatum", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.ok(accessWindowOpen({ accessStartsAt: null, accessEndsAt: null }, now));
  assert.ok(!accessWindowOpen({ accessStartsAt: new Date("2026-12-02"), accessEndsAt: null }, now));
  assert.ok(!accessWindowOpen({ accessStartsAt: null, accessEndsAt: new Date("2026-11-30") }, now));
  assert.ok(accessWindowOpen({ accessStartsAt: new Date("2026-11-01"), accessEndsAt: new Date("2026-12-31") }, now));
});

test("vergrendeling verloopt vanzelf", () => {
  const now = new Date();
  assert.ok(isLocked({ lockedUntil: new Date(now.getTime() + 60_000) }, now));
  assert.ok(!isLocked({ lockedUntil: new Date(now.getTime() - 1) }, now));
  assert.ok(!isLocked({ lockedUntil: null }, now));
});

test("wachtwoordbeleid", () => {
  assert.ok(!passwordSchema.safeParse("kort").success);
  assert.ok(!passwordSchema.safeParse("wachtwoord12").success, "voorspelbaar");
  assert.ok(passwordSchema.safeParse("Een-zin-van-woorden-2026").success);
  assert.ok(!passwordSchema.safeParse("x".repeat(129)).success);
});

test("voorkeurwijziging overschrijft geen andere velden (Zod 4 vult defaults in .partial() in)", async () => {
  const { preferencesPatchSchema, readPreferences } = await import("../src/lib/preferences");
  const patch = preferencesPatchSchema.parse({ showPlanned: true });
  assert.deepEqual(patch, { showPlanned: true });
  const merged = readPreferences({ ...readPreferences({ theme: "dark", scheme: "dusk" }), ...patch });
  assert.equal(merged.theme, "dark");
  assert.equal(merged.scheme, "dusk");
});
