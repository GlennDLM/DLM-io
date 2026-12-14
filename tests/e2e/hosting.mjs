// End-to-end test fase 12B (hosting & domeinen: inventaris, koppelen, verlengen + facturatieverzoek, opzeggen, controle,
// overzichten, CSV-import, klantkaart, dagelijkse cron, rechten, prullenbak).
// Draai NA auth → team → klanten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json [CRON_SECRET=…] SHOTS=map node tests/e2e/hosting.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STATE = process.env.STATE;
const SHOTS = process.env.SHOTS;
const CRON = process.env.CRON_SECRET;
const EMP = { email: "klanttester@voorbeeld.test", password: "Klanten-in-Drenthe-2026!" };
const ok = (m) => console.log("✓", m);
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const RUN = Date.now().toString(36).slice(-4);
const COMPANY = `E2E Garage ${RUN}`;
const DOMAIN = `garage-${RUN}.nl`;
const HOSTING = `Webhosting Pro ${RUN}`;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const plus = (n) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const nl = (iso) => iso.split("-").reverse().join("-");
const nextYear = (iso) => { const [y, m, d] = iso.split("-").map(Number); const last = new Date(Date.UTC(y + 1, m, 0)).getUTCDate(); return new Date(Date.UTC(y + 1, m - 1, Math.min(d, last))).toISOString().slice(0, 10); };

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) console.log("[browser]", m.text().slice(0, 300)); });
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();
const main = page.getByRole("main");

// 0. Klant
await page.goto(BASE + "/klanten");
await page.getByRole("button", { name: "Nieuwe klant" }).first().click();
const kd = page.getByRole("dialog", { name: "Nieuwe klant" });
await kd.getByLabel("Bedrijfsnaam").fill(COMPANY);
await kd.getByRole("button", { name: "Klant aanmaken" }).click();
await page.waitForURL(/\/klanten\/[^/?]+$/);
const clientUrl = page.url();
const clientId = clientUrl.split("/").pop();
ok("klant aangemaakt");

// 1. Werkplekken → Hosting & domeinen
await page.goto(BASE + "/werkplekken");
await page.getByRole("list", { name: "Werkplekken" }).getByRole("link", { name: /Hosting & domeinen/ }).click();
await page.getByRole("heading", { name: "Hosting & domeinen", level: 1 }).waitFor();
await page.waitForLoadState("networkidle");
ok("werkplek Hosting & domeinen beschikbaar");

// 2. Hostingpakket via + Nieuw (met verlenging binnen de herinneringstermijn)
await page.getByRole("button", { name: "Nieuw", exact: true }).click();
await page.getByRole("menuitem", { name: /Nieuw domein of hosting/ }).click();
let d = page.getByRole("dialog", { name: /Hosting, domein of licentie toevoegen/ });
await d.getByLabel("Soort").selectOption("HOSTING");
await d.getByRole("button", { name: "Toevoegen" }).click();
await toast(page, "Controleer de gemarkeerde velden");
await d.getByRole("textbox", { name: /^Naam/ }).fill(HOSTING);
await d.getByLabel("Klant").selectOption({ label: COMPANY });
await d.getByLabel("Leverancier").fill("Antagonist");
await d.getByLabel("Verlengdatum").fill(plus(20));
await d.getByLabel(/^Verkoopprijs/).fill("180,00");
await d.getByLabel(/^Inkoopprijs/).fill("60");
await d.getByLabel("Facturatieverzoek maken bij elke verlenging").check();
await d.getByLabel("Verantwoordelijk").selectOption({ label: "Klant Tester" });
await d.getByRole("button", { name: "Toevoegen" }).click();
await page.waitForURL(/\/werkplekken\/hosting\/(?!verlengingen|klanten|importeren)[^/?]+$/);
const hostingUrl = page.url();
await page.getByRole("heading", { name: HOSTING, level: 1 }).waitFor();
await main.getByLabel("Bedragen").getByText(/€\s?120,00/).waitFor(); // marge
ok("hostingpakket toegevoegd (validatie, verkoop, inkoop en marge)");

// 3. Domein koppelen aan het pakket; dubbel domein en ongeldige naam geweigerd
await main.getByRole("button", { name: "Koppelen" }).click();
d = page.getByRole("dialog", { name: /Hosting, domein of licentie toevoegen/ });
assert.equal(await d.getByLabel("Soort").inputValue(), "DOMAIN");
assert.equal(await d.getByLabel("Gehost op (optioneel)").evaluate((s) => s.options[s.selectedIndex].text), `Hosting ${HOSTING}`);
await d.getByLabel("Domeinnaam").fill("geen domein");
await d.getByLabel("Verlengdatum").fill(plus(200));
await d.getByRole("button", { name: "Toevoegen" }).click();
await d.getByText("Ongeldige domeinnaam").waitFor();
await d.getByLabel("Domeinnaam").fill(`https://${DOMAIN}/contact`);
await d.getByLabel(/^Verkoopprijs/).fill("15");
await d.getByLabel(/^Inkoopprijs/).fill("4,99");
await d.getByRole("button", { name: "Toevoegen" }).click();
await page.waitForURL((u) => u.href !== hostingUrl && /\/werkplekken\/hosting\/[^/?]+$/.test(u.pathname));
const domainUrl = page.url();
await page.getByRole("heading", { name: DOMAIN, level: 1 }).waitFor();
await main.getByRole("link", { name: HOSTING }).waitFor();
// Dubbel
await page.goto(BASE + "/werkplekken/hosting?nieuw=1");
d = page.getByRole("dialog", { name: /Hosting, domein of licentie toevoegen/ });
await d.getByLabel("Domeinnaam").fill(DOMAIN.toUpperCase());
await d.getByLabel("Verlengdatum").fill(plus(100));
await d.getByRole("button", { name: "Toevoegen" }).click();
await toast(page, `${DOMAIN} staat al in de inventaris`);
await d.getByRole("button", { name: "Annuleren" }).click();
ok("domein gekoppeld aan het pakket (genormaliseerd); dubbel en ongeldig geweigerd");

// 4. Controle nu uitvoeren (testomgeving heeft geen DNS voor dit domein → probleem, met uitleg)
await page.goto(domainUrl);
await main.getByRole("button", { name: "Nu controleren" }).click();
await toast(page, "Controle uitgevoerd");
await main.getByLabel("Controle").getByText("Probleem").waitFor();
await main.getByLabel("Controle").getByText(/geen DNS-record|antwoordt niet|HTTPS/).waitFor();
await page.getByRole("list", { name: "Historie" }).getByText(/^Controle: /).waitFor();
ok("SSL-/bereikbaarheidscontrole uitgevoerd en vastgelegd");

// 5. Verlenging vastleggen met facturatieverzoek
await page.goto(hostingUrl);
await main.getByRole("button", { name: "Verlenging vastleggen" }).click();
const rf = page.getByRole("form", { name: "Verlenging vastleggen" });
assert.ok(await rf.getByLabel(/Facturatieverzoek maken/).isChecked(), "factuur staat aan (volgt de instelling)");
await rf.getByRole("button", { name: "Verlengen" }).click();
await toast(page, `Verlengd tot ${nl(nextYear(plus(20)))}`);
await main.getByLabel("Facturatieverzoeken").getByText(/€\s?180,00/).waitFor();
await page.goto(BASE + "/losse-uren?tab=facturatie");
await page.getByRole("link", { name: HOSTING }).first().waitFor();
ok("verlenging vastgelegd: datum een jaar verder en facturatieverzoek voorbereid (zichtbaar bij Losse uren)");

// 6. Opzeggen
await page.goto(domainUrl);
await main.getByRole("button", { name: "Opzeggen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Opzeggen" }).click();
await toast(page, "Opgezegd.");
await main.getByText("Opgezegd", { exact: true }).first().waitFor();
await main.getByRole("button", { name: "Opzegging intrekken" }).waitFor();
ok("domein opgezegd (loopt tot de verlengdatum)");

// 7. Overzicht, filters, verlengingen en winstgevendheid per klant
await page.goto(`${BASE}/werkplekken/hosting?q=${RUN}`);
const table = page.getByRole("table", { name: "Hosting en domeinen" });
await table.getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
await table.getByRole("link", { name: new RegExp(HOSTING) }).waitFor();
await page.goto(`${BASE}/werkplekken/hosting?q=${RUN}&soort=DOMAIN`);
await table.getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
assert.equal(await table.getByRole("link", { name: new RegExp(HOSTING) }).count(), 0);
await page.goto(`${BASE}/werkplekken/hosting?q=${RUN}&signaal=controle`);
await table.getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
await page.goto(BASE + "/werkplekken/hosting/verlengingen?dagen=365");
await page.getByRole("link", { name: DOMAIN }).waitFor();
await page.getByText("Opgezegd, stopt").first().waitFor();
await page.goto(BASE + "/werkplekken/hosting/klanten");
const prow = page.getByRole("row", { name: new RegExp(COMPANY) });
await prow.waitFor();
// Lopend: hosting 180/j + domein 15/j (opgezegd telt nog mee) = 16,25 p/m; kosten 64,99/j = 5,42 p/m
assert.match(await prow.innerText(), /€\s?16,25/);
assert.match(await prow.innerText(), /€\s?10,83/);
await shot(page, "12b-01-per-klant");
ok("overzicht met filters, verlengingenkalender en marge per klant (omgerekend per maand)");

// 8. CSV-import
await page.goto(BASE + "/werkplekken/hosting/importeren");
const im = page.getByRole("form", { name: "CSV importeren" });
await im.getByLabel("Inhoud").fill([
  "soort;naam;klant;leverancier;verlengdatum;periode;inkoop;verkoop",
  `domein;shop-${RUN}.nl;${COMPANY};TransIP;${nl(plus(300))};jaar;4,99;15`,
  `e-mail;Microsoft 365 ${RUN};${COMPANY};Microsoft 365;${plus(25)};maand;5,60;9,95`,
  `domein;${DOMAIN};${COMPANY};TransIP;${nl(plus(300))};jaar;;`,
  `domein;onbekend-${RUN}.nl;Klant die niet bestaat;;${nl(plus(300))};jaar;;`,
].join("\n"));
await im.getByRole("button", { name: "Importeren" }).click();
const res = page.getByRole("status", { name: "Resultaat import" });
await res.getByText(/2\s*toegevoegd/).waitFor();
await res.getByText(/Regel 4: .*al in de inventaris/).waitFor();
await res.getByText(/Regel 5: Klant "Klant die niet bestaat" niet gevonden/).waitFor();
ok("CSV-import: 2 toegevoegd, dubbel domein en onbekende klant overgeslagen met reden");

// 9. Klantkaart: tabblad Hosting & domeinen
await page.goto(clientUrl);
await page.getByRole("tab", { name: /Hosting & domeinen/ }).click();
const cl = page.getByRole("list", { name: "Hosting en domeinen van deze klant" });
for (const n of [HOSTING, DOMAIN, `shop-${RUN}.nl`, `Microsoft 365 ${RUN}`]) await cl.getByRole("link", { name: n }).waitFor();
await page.getByText(/Samen €\s?[\d.,]+ per maand · kosten/).waitFor();
ok("klantkaart toont alle posten met totaal per maand");

// 10. Dagelijkse cron: herinnering, automatisch verlengen + factuur, opgezegd → beëindigd; herhalen doet niets dubbel
if (CRON) {
  // Post met verlengdatum gisteren, automatisch verlengen en factureren
  await page.goto(BASE + "/werkplekken/hosting?nieuw=1");
  d = page.getByRole("dialog", { name: /Hosting, domein of licentie toevoegen/ });
  await d.getByLabel("Soort").selectOption("LICENSE");
  await d.getByRole("textbox", { name: /^Naam/ }).fill(`Elementor Pro ${RUN}`);
  await d.getByLabel("Klant").selectOption({ label: COMPANY });
  await d.getByLabel("Periode").selectOption("MONTHLY");
  await d.getByLabel("Verlengdatum").fill(plus(-1));
  await d.getByLabel(/^Verkoopprijs/).fill("10");
  await d.getByLabel("Facturatieverzoek maken bij elke verlenging").check();
  await d.getByRole("button", { name: "Toevoegen" }).click();
  await page.waitForURL(/\/werkplekken\/hosting\/[^/?]+$/);
  const licUrl = page.url();
  const hit = async () => { const r = await page.request.get(BASE + "/api/cron/daily", { headers: { Authorization: `Bearer ${CRON}` } }); assert.equal(r.status(), 200); return (await r.json()).hosting; };
  const first = await hit();
  const second = await hit();
  assert.ok(first.renewed >= 1 && first.invoices >= 1 && first.tasks >= 1, JSON.stringify(first));
  assert.equal(second.renewed + second.invoices + second.tasks, 0, `tweede keer niets: ${JSON.stringify(second)}`);
  await page.goto(licUrl);
  const hist = page.getByRole("list", { name: "Historie" });
  await hist.getByText(/Automatisch verlengd tot .*facturatieverzoek F-\d+/).waitFor();
  await page.goto(hostingUrl);
  await page.getByRole("list", { name: "Historie" }).getByText(/Verlengd tot/).waitFor();
  // Herinnering voor de e-mailpost (verlengt binnen 30 dagen)
  await page.goto(`${BASE}/werkplekken/hosting?q=${encodeURIComponent(`Microsoft 365 ${RUN}`)}`);
  await page.getByRole("table", { name: "Hosting en domeinen" }).getByRole("link", { name: new RegExp(`Microsoft 365 ${RUN}`) }).click();
  await page.getByRole("list", { name: "Historie" }).getByText(/Herinneringstaak aangemaakt/).waitFor();
  ok(`dagelijkse cron: ${first.renewed} verlengd, ${first.invoices} facturatieverzoek(en), ${first.tasks} herinnering(en); tweede keer niets dubbel`);
} else {
  console.log("- cron overgeslagen (geen CRON_SECRET)");
}

// 11. Rechten: medewerker ziet geen inkoop/marge en geen andermans posten
const internal = await (async () => {
  await page.goto(BASE + "/werkplekken/hosting?nieuw=1");
  const x = page.getByRole("dialog", { name: /Hosting, domein of licentie toevoegen/ });
  await x.getByLabel("Soort").selectOption("OTHER");
  await x.getByRole("textbox", { name: /^Naam/ }).fill(`Interne opslag ${RUN}`);
  await x.getByLabel("Periode").selectOption("ONCE");
  await x.getByRole("button", { name: "Toevoegen" }).click();
  await page.waitForURL(/\/werkplekken\/hosting\/[^/?]+$/);
  return page.url().replace(/^https?:\/\/[^/]+/, "");
})();
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
await emp.goto(hostingUrl);
await emp.getByRole("heading", { name: HOSTING, level: 1 }).waitFor();
const eb = emp.getByRole("main").getByLabel("Bedragen");
await eb.getByText(/€\s?180,00/).waitFor();
assert.equal(await eb.getByText(/Inkoopprijs|Marge/).count(), 0, "geen inkoop of marge zonder recht op financiën");
await emp.getByRole("main").getByRole("button", { name: "Bewerken" }).click();
await emp.getByRole("dialog").getByText(/alleen zichtbaar met recht op financiën/).waitFor();
assert.equal(await emp.getByRole("dialog").getByLabel(/^Inkoopprijs/).count(), 0);
await emp.getByRole("dialog").getByRole("button", { name: "Annuleren" }).click();
assert.equal((await emp.goto(BASE + internal)).status(), 404, "interne post van een ander → 404");
assert.equal((await emp.goto(BASE + "/werkplekken/hosting/klanten")).status(), 404, "winstgevendheid zonder financiën → 404");
await empCtx.close();
ok("rechten: medewerker ziet verkoop maar geen inkoop/marge, geen interne posten van anderen, geen winstoverzicht");

// 12. Prullenbak en herstellen
await page.goto(domainUrl);
await main.getByRole("button", { name: "Verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.waitForURL(/\/werkplekken\/hosting$/);
assert.equal((await page.goto(domainUrl)).status(), 404);
await page.goto(BASE + "/prullenbak");
await page.getByRole("row", { name: new RegExp(DOMAIN) }).getByRole("button", { name: "Herstellen" }).click();
await toast(page, "hersteld");
await page.goto(domainUrl);
await page.getByRole("heading", { name: DOMAIN, level: 1 }).waitFor();
ok("domein naar de prullenbak en hersteld");

// 13. Mobiel zonder horizontale scroll
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/werkplekken/hosting", hostingUrl.replace(/^https?:\/\/[^/]+/, ""), "/werkplekken/hosting/verlengingen", "/werkplekken/hosting/klanten", "/werkplekken/hosting/importeren"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => {
    // Ook geclipte overloop meten; inhoud binnen een eigen scrollcontainer (tabellen) telt niet
    const inScroller = (e) => { for (let p = e.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true; } return false; };
    const rights = [...document.querySelectorAll("main *")].filter((e) => !inScroller(e)).map((e) => e.getBoundingClientRect().right);
    return Math.max(document.documentElement.scrollWidth, ...rights) - window.innerWidth;
  });
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await shot(m, "12b-02-mobiel");
await mob.close();
await page.goto(hostingUrl);
await shot(page, "12b-03-detail");
ok("mobiel zonder horizontale scroll");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log(`Hosting & domeinen: alle stappen geslaagd (${clientId}).`);
