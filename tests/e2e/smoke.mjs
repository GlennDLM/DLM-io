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

await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Klanten/ }).click();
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
const phone = "050-" + String(Date.now()).slice(-7); // unieke wijziging per run
await page.getByLabel("Telefoonnummer").fill(phone);
await page.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Bedrijfsgegevens opgeslagen.").waitFor();
await page.reload();
assert.equal(await page.getByLabel("Postcode").inputValue(), "9711 AB");
assert.equal(await page.getByLabel("Plaats").inputValue(), "Groningen");
assert.equal(await page.getByLabel("Telefoonnummer").inputValue(), phone);
const firstLogRow = page.getByRole("table", { name: "Wijzigingshistorie" }).getByRole("row").nth(1);
assert.match(await firstLogRow.innerText(), /Bedrijfsgegevens gewijzigd/);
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

// Bovenbalk: snelle acties, meldingen, gebruikersmenu
await page.getByRole("button", { name: "Nieuw" }).click();
assert.equal(await page.getByRole("menuitem", { name: /Losse uren registreren/ }).getAttribute("aria-disabled"), "true");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Meldingen" }).click();
await page.getByText("Geen meldingen").waitFor();
await page.keyboard.press("Escape");
ok("snelle acties (geplande acties uitgeschakeld met fase) en meldingencentrum");

await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Donker" }).click();
assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
await page.getByRole("switch", { name: /Geplande modules tonen/ }).click();
await page.keyboard.press("Escape");
assert.equal(await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Klanten/ }).count(), 0);
ok("voorkeuren: donker thema en geplande modules verbergen");
await shot(page, "05b-donker-alleen-beschikbaar");
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("switch", { name: /Geplande modules tonen/ }).click();
await page.keyboard.press("Escape");

// Sectie inklappen en sidebar inklappen, blijft bewaard
await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("button", { name: "Werkplekken" }).click();
assert.equal(await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /^Drone/ }).count(), 0);
await page.getByRole("button", { name: "Menu inklappen" }).click();
await page.goto(BASE + "/");
assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
await page.getByRole("button", { name: "Menu uitklappen" }).waitFor();
ok("donkere modus, ingeklapte sidebar en menusecties blijven bewaard");
await shot(page, "05-dashboard-donker-ingeklapt");
await page.getByRole("button", { name: "Menu uitklappen" }).click();
await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("button", { name: "Werkplekken" }).click();

// Ontwerppagina
await page.evaluate(() => localStorage.setItem("dlm-theme", "light"));
await page.goto(BASE + "/ontwerp");
await page.getByText("Ontwerpvoorbeeld met fictieve gegevens.").waitFor();
await shot(page, "08-ontwerp-componenten");
for (const [tab, name] of [["Dashboard", "09-ontwerp-dashboard"], ["Klantkaart", "10-ontwerp-klantkaart"], ["Tabel & filters", "11-ontwerp-tabel"], ["Formulier", "12-ontwerp-formulier"], ["Projectpagina", "13-ontwerp-project"]]) {
  await page.getByRole("tab", { name: tab }).click();
  await page.waitForTimeout(150);
  await shot(page, name);
}
await page.getByRole("tab", { name: "Tabel & filters" }).click();
await page.getByPlaceholder("Zoek op naam…").fill("zzz");
await page.getByText("Geen klanten gevonden").waitFor();
ok("ontwerppagina: alle tabbladen, filters en lege toestand werken");
await page.getByRole("tab", { name: "Componenten" }).click();
await page.getByRole("button", { name: "Modal openen" }).click();
await page.getByRole("dialog", { name: /Nieuwe contactpersoon/ }).waitFor();
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Zijpaneel openen" }).click();
await page.getByRole("dialog", { name: /Homepage development/ }).waitFor();
await page.keyboard.press("Escape");
ok("modal en zijpaneel openen en sluiten met Esc");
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
await mp.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Dashboard/ }).click();
await mp.getByRole("heading", { name: "Dashboard" }).waitFor();
ok("mobiel: geen horizontale scroll, menu werkt");
await mp.getByRole("button", { name: "Menu openen" }).click();
await shot(mp, "07-mobiel-menu");
await mp.keyboard.press("Escape");
await mp.goto(BASE + "/ontwerp");
await mp.getByRole("tab", { name: "Klantkaart" }).click();
assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "ontwerppagina mobiel zonder horizontale scroll");
await shot(mp, "14-mobiel-klantkaart");
await m.close();

const r = await fetch(BASE + "/bestaat-niet");
assert.equal(r.status, 404);
ok("onbekende route geeft 404");
await browser.close();
console.log("Alle rooktests geslaagd.");
