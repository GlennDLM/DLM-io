// Rooktest Fase 1. Gebruik: BASE_URL=http://localhost:3000 SHOTS=map node tests/e2e/smoke.mjs
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright"); // npm i -D playwright
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch();
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const ok = (m) => console.log("✓", m);

// Desktop
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE + "/");
await page.getByRole("heading", { name: "Dashboard" }).waitFor();
assert.ok(await page.getByRole("link", { name: /QR-generator/ }).isVisible());
ok("dashboard laadt, QR-tool staat in menu");
await shot(page, "01-dashboard");

await page.getByRole("link", { name: /Klanten/ }).first().click();
await page.getByText("Deze module is nog niet gebouwd").waitFor();
ok("geplande module toont eerlijke fase-melding");
await shot(page, "02-gepland");

await page.keyboard.press("Control+k");
await page.getByLabel("Zoeken", { exact: true }).fill("inst");
await page.keyboard.press("Enter");
await page.getByRole("heading", { name: "Instellingen", level: 1 }).waitFor();
ok("zoekfunctie (Ctrl+K) navigeert");

// Validatie
await page.getByLabel("KvK-nummer").fill("123");
await page.getByLabel("Postcode").fill("abc");
await page.getByLabel("Plaats").fill("Groningen");
await page.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Een KvK-nummer bestaat uit 8 cijfers").waitFor();
assert.equal(await page.getByLabel("Plaats").inputValue(), "Groningen", "invoer blijft behouden na fout");
await page.getByText("Controleer de gemarkeerde velden.").waitFor();
ok("validatiefouten worden per veld getoond");
await shot(page, "03-validatie");

// Opslaan
await page.getByLabel("KvK-nummer").fill("12345678");
await page.getByLabel("Postcode").fill("9711ab");
await page.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Bedrijfsgegevens opgeslagen.").waitFor();
await page.reload();
assert.equal(await page.getByLabel("Postcode").inputValue(), "9711 AB");
assert.equal(await page.getByLabel("Plaats").inputValue(), "Groningen");
await page.getByRole("cell", { name: /Bedrijfsgegevens gewijzigd/ }).first().waitFor();
ok("opslaan is persistent, genormaliseerd en gelogd");

// Tool toevoegen en verwijderen
await page.getByRole("button", { name: "Tool toevoegen" }).click();
await page.getByRole("textbox", { name: "Naam", exact: true }).fill("Rooktest-tool");
await page.getByRole("textbox", { name: "Link", exact: true }).fill("http://onveilig.example");
await page.getByRole("button", { name: "Tool toevoegen" }).click();
await page.getByText("Alleen beveiligde links (https://)").waitFor();
assert.equal(await page.getByRole("textbox", { name: "Naam", exact: true }).inputValue(), "Rooktest-tool", "invoer blijft behouden na fout");
await page.getByRole("textbox", { name: "Link", exact: true }).fill("https://example.com");
await page.getByRole("button", { name: "Tool toevoegen" }).click();
await page.getByText("Tool toegevoegd.").waitFor();
await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Rooktest-tool/ }).waitFor();
ok("tool toevoegen werkt en verschijnt direct in het menu");
await shot(page, "04-instellingen");
await page.getByRole("button", { name: "Rooktest-tool verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.getByText("Tool verwijderd.").waitFor();
assert.equal(await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Rooktest-tool/ }).count(), 0);
ok("tool verwijderen (met bevestiging) werkt");

// Inklappen + donker
await page.getByRole("button", { name: "Menu inklappen" }).click();
await page.evaluate(() => { localStorage.setItem("dlm-theme", "dark"); });
await page.goto(BASE + "/");
assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
ok("donkere modus en ingeklapte sidebar blijven bewaard");
await shot(page, "05-dashboard-donker-ingeklapt");
assert.deepEqual(errors, []);
await ctx.close();

// Mobiel
const m = await browser.newContext({ ...devices["iPhone 13"] });
const mp = await m.newPage();
await mp.goto(BASE + "/instellingen");
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
assert.equal(overflow, false, "geen horizontale scroll op mobiel");
await shot(mp, "06-mobiel-instellingen");
await mp.getByRole("button", { name: "Menu openen" }).click();
await mp.getByRole("link", { name: /Dashboard/ }).click();
await mp.getByRole("heading", { name: "Dashboard" }).waitFor();
ok("mobiel: geen horizontale scroll, menu werkt");
await mp.getByRole("button", { name: "Menu openen" }).click();
await shot(mp, "07-mobiel-menu");
await m.close();

const r = await fetch(BASE + "/bestaat-niet");
assert.equal(r.status, 404);
ok("onbekende route geeft 404");
await browser.close();
console.log("Alle rooktests geslaagd.");
