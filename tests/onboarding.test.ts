import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TEMPLATES, blockingItems, fillEmail, looksLikePassword, mergeItems, onboardingProgress } from "../src/lib/onboarding";

test("standaardtemplates volgen masterplan §20 en vragen nooit om wachtwoorden", () => {
  assert.deepEqual(DEFAULT_TEMPLATES.map((t) => t.name), ["Basis", "Website", "SEO en Google", "Social media en advertising"]);
  const items = DEFAULT_TEMPLATES.flatMap((t) => t.items);
  assert.equal(items.length, 18);
  for (const title of ["Logo's", "Huisstijlrichtlijnen", "Hostingtoegang", "Domeintoegang", "Google Analytics", "Google Search Console", "Google Bedrijfsprofiel", "Meta Business Manager", "Facebook", "Instagram", "LinkedIn", "TikTok", "Contactpersonen", "Bedrijfsfoto's", "Bedrijfsinformatie", "Website-informatie"]) {
    assert.ok(items.some((i) => i.title === title), title);
  }
  for (const i of items) {
    assert.ok(!/stuur (ons )?(je |het )?wachtwoord/i.test(i.instructions), i.title);
    if (i.link) assert.match(i.link, /^https:\/\//);
  }
});

test("templates samenvoegen: één onderdeel per titel, strengste instelling telt", () => {
  const a = [{ title: "Logo", required: false, blocksProject: false }, { title: "Foto's" }];
  const b = [{ title: "logo ", required: true, blocksProject: true }, { title: "Domein" }];
  const m = mergeItems([a, b]);
  assert.deepEqual(m.map((i) => i.title), ["Logo", "Foto's", "Domein"]);
  assert.equal(m[0].required, true);
  assert.equal(m[0].blocksProject, true);
});

test("voortgang telt alleen verplichte onderdelen", () => {
  const p = onboardingProgress([
    { status: "APPROVED", required: true }, { status: "DELIVERED", required: true }, { status: "REQUESTED", required: true },
    { status: "NOT_NEEDED", required: true }, { status: "REQUESTED", required: false },
  ]);
  assert.equal(p.total, 3);
  assert.equal(p.done, 1);
  assert.equal(p.percent, 33);
  assert.equal(p.toReview, 1);
  assert.equal(p.waiting, 2);
  assert.equal(onboardingProgress([]).percent, 100);
});

test("blokkerende onderdelen zolang niet gecontroleerd of niet nodig", () => {
  const items = [
    { title: "a", status: "DELIVERED" as const, blocksProject: true }, { title: "b", status: "APPROVED" as const, blocksProject: true },
    { title: "c", status: "NOT_NEEDED" as const, blocksProject: true }, { title: "d", status: "REQUESTED" as const, blocksProject: false },
  ];
  assert.deepEqual(blockingItems(items).map((i) => i.title), ["a"]);
});

test("e-mailadres invullen in instructies", () => {
  assert.equal(fillEmail("Voeg {email} toe", "info@example.nl"), "Voeg info@example.nl toe");
  assert.equal(fillEmail("Voeg {email} toe", null), "Voeg ons e-mailadres toe");
  assert.equal(fillEmail(null, "x@y.nl"), "");
});

test("wachtwoorden in antwoorden herkennen", () => {
  assert.equal(looksLikePassword("wachtwoord: Geheim123"), true);
  assert.equal(looksLikePassword("Password=abc"), true);
  assert.equal(looksLikePassword("ww: test"), true);
  assert.equal(looksLikePassword("We hebben toegang verleend aan jullie e-mailadres"), false);
  assert.equal(looksLikePassword("Het wachtwoord sturen we niet, bel ons maar"), false);
  assert.equal(looksLikePassword("Business Manager-ID: 123456"), false);
});
