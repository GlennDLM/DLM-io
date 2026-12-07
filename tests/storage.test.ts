import { test } from "node:test";
import assert from "node:assert/strict";
import { presignUrl } from "../src/lib/s3-sign";

// Officieel voorbeeld uit de AWS-documentatie ("Authenticating Requests: Using Query Parameters").
test("SigV4 presigned GET komt overeen met het AWS-referentievoorbeeld", () => {
  const url = presignUrl(
    { endpoint: "https://s3.amazonaws.com", region: "us-east-1", bucket: "examplebucket", accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" },
    { method: "GET", key: "test.txt", expiresIn: 86400, now: new Date("2013-05-24T00:00:00Z"), virtualHost: true },
  );
  assert.ok(url.startsWith("https://examplebucket.s3.amazonaws.com/test.txt?"));
  assert.ok(url.endsWith("X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404"), url);
});

test("SigV4: path-style en speciale tekens in de bestandsnaam", () => {
  const url = presignUrl(
    { endpoint: "https://acc.r2.cloudflarestorage.com", region: "auto", bucket: "transfers", accessKeyId: "k", secretAccessKey: "s" },
    { method: "PUT", key: "t/abc/Foto's mei 2026.jpg", expiresIn: 900, now: new Date("2026-12-07T10:00:00Z") },
  );
  assert.ok(url.startsWith("https://acc.r2.cloudflarestorage.com/transfers/t/abc/Foto%27s%20mei%202026.jpg?"));
  assert.match(url, /X-Amz-Expires=900/);
});

test("tools: zichtbaarheid per rol/vakgebied, UTM-link, SEO-lengte, wachtwoorden", async () => {
  const { toolVisibleFor, buildUtmUrl, seoCheck, generatePassword, generatePassphrase } = await import("../src/lib/tools");
  const user = { roleIds: ["r1"], disciplineIds: ["d1"], isSuperAdmin: false };
  assert.equal(toolVisibleFor({ roleIds: [], disciplineIds: [] }, user), true);
  assert.equal(toolVisibleFor({ roleIds: ["r2"], disciplineIds: [] }, user), false);
  assert.equal(toolVisibleFor({ roleIds: ["r1"], disciplineIds: ["d9"] }, user), false);
  assert.equal(toolVisibleFor({ roleIds: ["r2"], disciplineIds: [] }, { ...user, isSuperAdmin: true }), true);
  assert.equal(buildUtmUrl("deleomedia.nl/actie?x=1", { source: "Facebook", medium: "cpc", campaign: "Kerst 2026" }),
    "https://deleomedia.nl/actie?x=1&utm_source=facebook&utm_medium=cpc&utm_campaign=kerst_2026");
  assert.equal(buildUtmUrl("javascript:alert(1)", { source: "a", medium: "b", campaign: "c" }), null);
  assert.equal(seoCheck("", "").title.state, "leeg");
  assert.equal(seoCheck("W".repeat(80), "x").title.state, "te lang");
  let i = 0; const rand = (n: number) => (i++ * 7) % n;
  const pw = generatePassword(16, { upper: true, digits: true, symbols: true }, rand);
  assert.equal(pw.length, 16);
  assert.match(pw, /[A-Z]/); assert.match(pw, /[2-9]/); assert.match(pw, /[!@#$%&*\-_=+?]/);
  assert.match(generatePassphrase(4, rand), /^[a-z]+-[a-z]+-[a-z]+-[a-z]+-\d{2}$/);
});

test("bestandsgroottes leesbaar", async () => {
  const { formatBytes } = await import("../src/lib/format");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1536), "1,5 KB");
  assert.equal(formatBytes(5 * 1024 ** 3), "5 GB");
  assert.equal(formatBytes(150 * 1024 ** 2), "150 MB");
});
