// Rooktest fase 1 (interface, instellingen, tools, designsysteem).
// Vanaf fase 2 is inloggen nodig: draai eerst tests/e2e/auth.mjs met STATE=… en geef
// hetzelfde pad mee:  BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/smoke.mjs
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright"); // npm i -D playwright
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch();
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const ok = (m) => console.log("✓", m);
const TOOL = `Rooktest-${Date.now()}`; // unieke naam per run

// Desktop
const STATE = process.env.STATE;
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, storageState: STATE });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("[browser]", m.text().slice(0, 300)); });

await page.goto(BASE + "/");
await page.getByRole("heading", { name: /^Goede(morgen|middag|navond), / }).waitFor();
const nav = page.getByRole("navigation", { name: "Hoofdmenu" });
assert.equal(await nav.getByRole("link").count(), 11, "standaard alleen werkende onderdelen (Dashboard, Mijn werk, Klanten, Projecten, Sales, Planning & uren, Werkplekken, Rapportages, Team, Instellingen, Fases)");
await nav.getByRole("link", { name: "Fases" }).click();
await page.getByRole("heading", { name: "Fases", exact: true }).waitFor();
await page.getByText("Contracten en klantonboarding").first().waitFor();
assert.ok(await page.getByRole("link", { name: /Sales → Contracten/ }).first().isVisible(), "fasepagina linkt naar de onderdelen");
ok("fasepagina: per fase wat er is gebouwd en waar het staat");
await page.goto(BASE + "/");
await page.getByRole("heading", { name: /^Goede(morgen|middag|navond), / }).waitFor();
await nav.getByRole("button", { name: "Tools" }).click();
// Submenu Tools: favorieten (na tools.mjs de UTM-generator), anders alle tools (o.a. de QR-generator)
await nav.getByRole("link", { name: /Alle tools/ }).waitFor();
assert.ok(await nav.getByRole("link", { name: /QR-generator|UTM-generator/ }).first().isVisible());
ok("dashboard laadt; menu toont alleen werkende onderdelen; tools onder Tools");
await shot(page, "01-dashboard");

await page.goto(BASE + "/financien");
await page.getByText("Dit onderdeel is nog niet gebouwd").waitFor();
await page.getByRole("main").getByRole("link", { name: /Facturatieverzoeken/ }).click();
await page.getByText("Dit onderdeel is nog niet gebouwd").waitFor();
await page.getByRole("navigation", { name: "Kruimelpad" }).getByRole("link", { name: "Financiën" }).waitFor();
// Navigeer in een realistisch tempo: direct (<~100 ms) na een vorige client-navigatie
// opnieuw navigeren laat de Next.js-router soms de oude pagina tonen (bekend punt, zie FASE-01).
await page.waitForLoadState("networkidle");
ok("gepland onderdeel toont fase en subonderdelen; kruimelpad naar hoofdonderdeel");
await shot(page, "02-gepland");

await page.keyboard.press("Control+k");
await page.getByLabel("Zoeken", { exact: true }).fill("inst");
await page.keyboard.press("Enter");
await page.getByRole("heading", { name: "Instellingen", level: 1 }).waitFor();
await page.waitForLoadState("networkidle");
ok("zoekfunctie (Ctrl+K) navigeert");

// Validatie
await page.getByLabel("KvK-nummer").fill("123");
await page.getByLabel("Postcode").fill("abc");
await page.getByLabel("Plaats").fill("Groningen");
await page.getByRole("form", { name: "Bedrijfsgegevens" }).getByRole("button", { name: "Opslaan" }).click();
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
await page.getByRole("form", { name: "Bedrijfsgegevens" }).getByRole("button", { name: "Opslaan" }).click();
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
await page.getByRole("textbox", { name: "Naam", exact: true }).fill(TOOL);
await page.getByRole("textbox", { name: "Link", exact: true }).fill("http://onveilig.example");
await page.getByRole("button", { name: "Tool toevoegen" }).click();
await page.getByText("Vul een volledige, beveiligde link in (https://…)").waitFor();
assert.equal(await page.getByRole("textbox", { name: "Naam", exact: true }).inputValue(), TOOL, "invoer blijft behouden na fout");
await page.getByRole("textbox", { name: "Link", exact: true }).fill("https://example.com");
await page.getByRole("button", { name: "Tool toevoegen" }).click();
await page.getByText("Tool toegevoegd.").waitFor();
await shot(page, "04-instellingen");
await page.goto(BASE + "/tools");
await page.getByRole("link", { name: new RegExp(TOOL) }).first().waitFor();
ok("tool toevoegen werkt en verschijnt direct bij Tools");
await page.goto(BASE + "/instellingen#tools");
await page.getByRole("button", { name: `${TOOL} verwijderen` }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.getByText("Tool verwijderd.").waitFor();
await page.goto(BASE + "/tools");
await page.getByRole("heading", { name: "Tools", exact: true }).waitFor();
assert.equal(await page.getByRole("link", { name: new RegExp(TOOL) }).count(), 0, "verwijderde tool is weg");
ok("tool verwijderen (met bevestiging) werkt");

// Bovenbalk: snelle acties, meldingen, gebruikersmenu
await page.getByRole("button", { name: "Nieuw" }).click();
assert.equal(await page.getByRole("menuitem", { name: /Nieuwe lead/ }).getAttribute("href"), "/sales/pipeline?nieuw=1", "nieuwe lead werkt sinds fase 9");
assert.equal(await page.getByRole("menuitem", { name: /Nieuwe offerte/ }).getAttribute("href"), "/sales/offertes/nieuw");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: /^Meldingen/ }).click();
await page.getByRole("link", { name: "Alle meldingen" }).waitFor();
await page.keyboard.press("Escape");
ok("snelle acties (geplande acties uitgeschakeld met fase) en meldingencentrum");

await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Donker" }).click();
assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
await page.getByRole("switch", { name: /Geplande onderdelen tonen/ }).click();
await page.keyboard.press("Escape");
assert.equal(await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Klanten/ }).count(), 1);
assert.ok(await page.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link").count() <= 12, "hoofdmenu blijft klein");
ok("voorkeuren: donker thema en geplande onderdelen tonen (max. 12 items)");
await shot(page, "05b-donker-alleen-beschikbaar");
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("switch", { name: /Geplande onderdelen tonen/ }).click();
await page.keyboard.press("Escape");

// Sidebar inklappen, blijft bewaard (wacht op de opslagbevestiging, zoals een gebruiker ook niet binnen milliseconden herlaadt)
await Promise.all([
  page.waitForResponse((r) => r.url().includes("/api/preferences") && r.ok() && (r.request().postData() ?? "").includes("sidebarCollapsed")),
  page.getByRole("button", { name: "Menu inklappen" }).click(),
]);
await page.goto(BASE + "/");
assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
await page.getByRole("button", { name: "Menu uitklappen" }).waitFor();
ok("donkere modus en ingeklapte sidebar blijven bewaard");
await shot(page, "05-dashboard-donker-ingeklapt");
await page.getByRole("button", { name: "Menu uitklappen" }).click();

// Ontwerppagina
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Licht" }).click();
await page.keyboard.press("Escape");
await page.goto(BASE + "/ontwerp");
await page.getByText("Ontwerpvoorbeeld met fictieve gegevens.").waitFor();
await shot(page, "08-ontwerp-huisstijl");
await page.getByRole("tab", { name: "Componenten" }).click();
await shot(page, "08b-ontwerp-componenten");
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

// Persoonlijke kleurindeling wijzigt de eigen weergave; dienstkleuren blijven gelijk
const webBadge = page.getByText("Web, AI & performance").first();
const sidebarBg = () => page.locator("aside").evaluate((e) => getComputedStyle(e).backgroundColor);
const badgeBefore = await webBadge.evaluate((e) => getComputedStyle(e).backgroundColor + "|" + getComputedStyle(e).color);
const sideBefore = await sidebarBg();
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Dusk" }).click();
await page.keyboard.press("Escape");
assert.equal(await page.evaluate(() => document.documentElement.dataset.scheme), "dusk");
assert.notEqual(await sidebarBg(), sideBefore, "sidebar volgt persoonlijke kleurindeling");
assert.equal(await sidebarBg(), "rgb(56, 74, 117)");
assert.equal(await webBadge.evaluate((e) => getComputedStyle(e).backgroundColor + "|" + getComputedStyle(e).color), badgeBefore, "dienstkleur blijft gelijk");
await page.reload();
assert.equal(await page.evaluate(() => document.documentElement.dataset.scheme), "dusk", "keuze blijft bewaard");
await shot(page, "15-kleurindeling-dusk");
for (const sc of ["Raspberry", "Peach", "Linen"]) {
  await page.getByRole("button", { name: "Gebruikersmenu" }).click();
  await page.getByRole("radio", { name: sc }).click();
  await page.keyboard.press("Escape");
  await shot(page, `15-kleurindeling-${sc.toLowerCase()}`);
}
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Prussian" }).click();
await page.keyboard.press("Escape");
assert.equal(await page.evaluate(() => document.documentElement.dataset.scheme), undefined);
ok("persoonlijke kleurindeling wisselt en blijft bewaard; dienstkleuren blijven gelijk");
assert.deepEqual(errors, []);
await ctx.close();

// Mobiel
const m = await browser.newContext({ ...devices["iPhone 13"], storageState: STATE });
const mp = await m.newPage();
await mp.goto(BASE + "/instellingen");
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
assert.equal(overflow, false, "geen horizontale scroll op mobiel");
await shot(mp, "06-mobiel-instellingen");
await mp.getByRole("button", { name: "Menu openen" }).click();
await mp.getByRole("navigation", { name: "Hoofdmenu" }).getByRole("link", { name: /Dashboard/ }).click();
await mp.getByRole("heading", { name: /^Goede(morgen|middag|navond), / }).waitFor();
ok("mobiel: geen horizontale scroll, menu werkt");
await mp.getByRole("button", { name: "Menu openen" }).click();
await shot(mp, "07-mobiel-menu");
await mp.keyboard.press("Escape");
await mp.goto(BASE + "/ontwerp");
await mp.getByRole("tab", { name: "Klantkaart" }).click();
assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "ontwerppagina mobiel zonder horizontale scroll");
await shot(mp, "14-mobiel-klantkaart");
await m.close();

const anon = await fetch(BASE + "/bestaat-niet", { redirect: "manual" });
assert.equal(anon.status, 307, "uitgelogd: doorsturen naar inloggen");
assert.match(anon.headers.get("location") ?? "", /\/login/);
const ctx404 = await browser.newContext({ storageState: STATE });
const r = await (await ctx404.newPage()).goto(BASE + "/bestaat-niet");
assert.equal(r.status(), 404, "ingelogd: echte 404");
await ctx404.close();
ok("onbekende route: ingelogd 404, uitgelogd doorsturen naar inloggen");
await browser.close();
console.log("Alle rooktests geslaagd.");
