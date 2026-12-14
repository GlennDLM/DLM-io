// End-to-end test fase 12A (werkplek Webdesign: websites, briefing, sitemap, onderhoud, portfolio, klantkaart, prullenbak, rechten).
// Draai NA auth → team → klanten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/webdesign.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STATE = process.env.STATE;
const SHOTS = process.env.SHOTS;
const EMP = { email: "klanttester@voorbeeld.test", password: "Klanten-in-Drenthe-2026!" };
const ok = (m) => console.log("✓", m);
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const RUN = Date.now().toString(36).slice(-4);
const COMPANY = `E2E Fietsenmaker ${RUN}`;
const DOMAIN = `fietsen-${RUN}.nl`;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const nl = (iso) => iso.split("-").reverse().join("-");

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("[browser]", m.text().slice(0, 300)); });
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();

// 0. Klant aanmaken
await page.goto(BASE + "/klanten");
await page.getByRole("button", { name: "Nieuwe klant" }).first().click();
const kd = page.getByRole("dialog", { name: "Nieuwe klant" });
await kd.getByLabel("Bedrijfsnaam").fill(COMPANY);
await kd.getByRole("button", { name: "Klant aanmaken" }).click();
await page.waitForURL(/\/klanten\/[^/?]+$/);
const clientUrl = page.url();
ok("klant aangemaakt");

// 1. Werkplekken-overzicht → Webdesign
await page.goto(BASE + "/werkplekken");
await page.getByRole("heading", { name: "Werkplekken", level: 1 }).waitFor();
const cards = page.getByRole("list", { name: "Werkplekken" });
await cards.getByText(/^Gepland · fase 1[2-9]/).first().waitFor();
await cards.getByRole("link", { name: /Webdesign/ }).click();
await page.getByRole("heading", { name: "Webdesign", level: 1 }).waitFor();
await page.waitForLoadState("networkidle");
ok("werkplekkenoverzicht: Webdesign beschikbaar, andere werkplekken gepland");

// 2. Nieuwe website via + Nieuw
await page.getByRole("button", { name: "Nieuw", exact: true }).click();
await page.getByRole("menuitem", { name: /Nieuwe website/ }).click();
const nd = page.getByRole("dialog", { name: "Nieuwe website" });
await nd.waitFor();
await nd.getByRole("button", { name: "Website toevoegen" }).click();
await toast(page, "Controleer de gemarkeerde velden");
await nd.getByLabel("Klant").selectOption({ label: COMPANY });
await nd.getByRole("textbox", { name: "Website", exact: true }).fill(`www.${DOMAIN}`);
await nd.getByLabel("Status").selectOption("BRIEFING");
await nd.getByLabel("Platform").selectOption("WordPress");
await nd.getByLabel("Stagingomgeving (optioneel)").fill(`staging.${DOMAIN}`);
await nd.getByLabel("Verantwoordelijk").selectOption({ label: "Klant Tester" });
await nd.getByLabel("Labels (optioneel)").fill("Webshop, meertalig");
await nd.getByLabel("Frequentie").selectOption("MONTHLY");
await nd.getByRole("button", { name: "Website toevoegen" }).click();
await page.waitForURL(/\/werkplekken\/webdesign\/(?!portfolio|onderhoud)[^/?]+$/);
const siteUrl = page.url();
const siteId = siteUrl.split("/").pop();
await page.getByRole("heading", { name: DOMAIN, level: 1 }).waitFor();
const main = page.getByRole("main");
await main.getByText("Briefing", { exact: true }).first().waitFor();
await main.getByRole("link", { name: `https://${"staging." + DOMAIN}`.replace("https://", "") }).waitFor();
await main.getByText("webshop", { exact: true }).waitFor();
ok("website aangemaakt (validatie, url genormaliseerd, labels, onderhoud)");

// 3. Briefing invullen en definitief maken → status Ontwerp
await page.getByRole("tab", { name: "Briefing" }).click();
const bf = page.getByRole("form", { name: "Briefing" });
await bf.getByLabel("Doel van de website").fill("Meer werkplaatsafspraken en verkoop van e-bikes.");
await bf.getByLabel("Doelgroep").fill("Forenzen en recreanten in Drenthe.");
await bf.getByRole("button", { name: "Opslaan", exact: true }).click();
await toast(page, "Briefing opgeslagen");
await bf.getByRole("button", { name: "Opslaan en definitief maken" }).click();
await toast(page, "Briefing definitief gemaakt");
await page.getByRole("tab", { name: "Briefing" }).click();
await bf.getByRole("button", { name: "Weer openzetten" }).waitFor();
assert.ok(await bf.getByLabel("Doel van de website").isDisabled(), "definitieve briefing is alleen-lezen");
assert.equal(await bf.getByLabel("Doelgroep").inputValue(), "Forenzen en recreanten in Drenthe.");
await page.getByRole("tab", { name: "Overzicht" }).click();
await main.getByText("Ontwerp", { exact: true }).first().waitFor();
ok("briefing opgeslagen en definitief gemaakt; status schuift door naar Ontwerp");

// 4. Sitemap: lijst plakken, pagina toevoegen, status, volgorde, verwijderen
await page.getByRole("tab", { name: /Sitemap/ }).click();
await main.getByText(/Nog geen pagina/).waitFor();
await main.getByRole("button", { name: "Lijst plakken" }).click();
const im = page.getByRole("dialog", { name: /Lijst met pagina/ });
await im.getByLabel("Pagina's").fill("Home\nFietsen\n  E-bikes\n  Stadsfietsen\nWerkplaats\nContact");
await im.getByRole("button", { name: "Toevoegen" }).click();
await toast(page, "6 pagina");
const sm = page.getByRole("list", { name: "Sitemap" });
await sm.getByRole("listitem").nth(5).waitFor();
assert.equal(await sm.getByRole("listitem").count(), 6);
await main.getByRole("button", { name: "Pagina", exact: true }).click();
const pd = page.getByRole("dialog", { name: "Pagina toevoegen" });
await pd.getByLabel("Naam").fill("Over ons");
await pd.getByLabel("Adres (optioneel)").fill("/over-ons");
await pd.getByLabel("Wie pakt het op").selectOption({ label: "Klant Tester" });
await pd.getByRole("button", { name: "Opslaan" }).click();
await sm.getByText("Over ons").waitFor();
assert.equal(await sm.getByRole("listitem").count(), 7);
// Status per pagina → voortgang
for (const name of ["Home", "E-bikes", "Contact"]) {
  await sm.getByLabel(`Status van ${name}`).selectOption("DONE");
  await page.waitForFunction((n) => document.querySelector(`select[aria-label="Status van ${n}"]`)?.value === "DONE", name);
  await page.waitForLoadState("networkidle");
}
await page.reload();
await page.getByRole("tab", { name: /Sitemap/ }).click();
await main.getByText("Klaar: 3").waitFor();
await main.getByText("43%").first().waitFor();
// Volgorde: Contact omhoog (voor Werkplaats)
const order = async () => sm.locator("li span.font-medium").allTextContents();
assert.deepEqual((await order()).slice(-3), ["Werkplaats", "Contact", "Over ons"]);
await sm.getByRole("button", { name: "Contact omhoog", exact: true }).click();
await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Sitemap"] li span.font-medium')].map((e) => e.textContent).join("|").includes("Contact|Werkplaats"));
// Subpagina's worden mee verwijderd
await sm.getByRole("button", { name: "Fietsen verwijderen", exact: true }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.waitForFunction(() => document.querySelectorAll('[aria-label="Sitemap"] li').length === 4);
assert.equal(await sm.getByText("E-bikes").count(), 0);
await shot(page, "12a-01-sitemap");
ok("sitemap: plakken met inspringing, pagina toevoegen, status → voortgang, volgorde, verwijderen met subpagina's");

// 5. Bewerken: live zetten, in portfolio
await page.getByRole("tab", { name: "Overzicht" }).click();
await main.getByRole("button", { name: "Bewerken" }).click();
const ed = page.getByRole("dialog", { name: "Website bewerken" });
assert.ok(await ed.getByLabel("Klant").isDisabled(), "klant is niet te wijzigen");
await ed.getByLabel("Status").selectOption("LIVE");
await ed.getByLabel("Tonen in het portfolio").check();
await ed.getByLabel("Portfoliotekst").fill(`Nieuwe website met werkplaatsplanner (${RUN}).`);
await ed.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Website opgeslagen");
await main.getByText("Live", { exact: true }).first().waitFor();
await main.getByText(new RegExp(`Live sinds`)).waitFor();
await page.getByRole("tab", { name: "Historie" }).click();
await page.getByRole("list", { name: "Historie" }).getByText(/Live/).first().waitFor();
ok("bewerken: status Live (livedatum gezet), portfolio aan, historie bijgewerkt");

// 6. Onderhoud vastleggen
await page.getByRole("tab", { name: /Onderhoud/ }).click();
await main.getByRole("button", { name: "Onderhoud vastleggen" }).click();
const mf = page.getByRole("form", { name: "Onderhoud vastleggen" });
assert.equal(await mf.getByLabel("Uitgevoerd op").inputValue(), today);
await mf.getByRole("checkbox", { name: "Back-up gemaakt en gecontroleerd" }).check();
await mf.getByRole("checkbox", { name: "CMS, thema en plugins bijgewerkt" }).check();
await mf.getByLabel("Opmerking bij Contactformulieren getest").fill("Formulier stuurt naar oud adres");
const points = await mf.getByRole("checkbox").count();
await mf.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Onderhoud vastgelegd");
const hist = page.getByRole("list", { name: "Onderhoudshistorie" });
await hist.getByText(`2/${points}`).waitFor();
const [y, mo, dd] = today.split("-").map(Number);
const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
const next = new Date(Date.UTC(y, mo, Math.min(dd, last))).toISOString().slice(0, 10);
await main.getByText(nl(next)).first().waitFor();
ok(`onderhoud vastgelegd (2 van ${points} punten); volgende beurt over een maand (${nl(next)})`);

// 7. Overzicht, filters, portfolio, onderhoudsplanning
await page.goto(BASE + "/werkplekken/webdesign?status=LIVE&q=" + RUN);
await page.getByRole("table", { name: "Websites" }).getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
await page.goto(BASE + "/werkplekken/webdesign?status=bouw&q=" + RUN);
await page.getByText("Geen websites gevonden").waitFor();
await page.goto(BASE + "/werkplekken/webdesign/portfolio");
await page.getByRole("list", { name: "Portfolio" }).getByText(`Nieuwe website met werkplaatsplanner (${RUN}).`).waitFor();
await page.goto(BASE + "/werkplekken/webdesign/onderhoud");
await page.getByRole("table", { name: "Onderhoudsplanning" }).getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
// Checklist aanpassen (beheerder)
const cl = page.getByRole("form", { name: "Checklist bewerken" });
const n = await cl.getByRole("textbox").count();
await cl.getByRole("button", { name: "Punt toevoegen" }).click();
await cl.getByLabel(`Controlepunt ${n + 1}`).fill(`Cookiebanner gecontroleerd ${RUN}`);
await cl.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Onderhoudschecklist opgeslagen");
await page.goto(siteUrl);
await page.getByRole("tab", { name: /Onderhoud/ }).click();
await main.getByRole("button", { name: "Onderhoud vastleggen" }).click();
await page.getByRole("form", { name: "Onderhoud vastleggen" }).getByRole("checkbox", { name: `Cookiebanner gecontroleerd ${RUN}` }).waitFor();
await main.getByRole("button", { name: "Annuleren" }).click();
await shot(page, "12a-02-onderhoud");
ok("filters, portfolio en onderhoudsplanning; aangepaste checklist verschijnt bij de volgende beurt");

// 8. Klantkaart: website met link naar de werkplek
await page.goto(clientUrl);
await page.getByRole("tab", { name: "Bedrijfsgegevens" }).click();
await page.getByRole("link", { name: `${"https://www." + DOMAIN} openen in werkplek Webdesign` }).click();
await page.waitForURL(siteUrl);
ok("klantkaart toont de website met link naar de werkplek");

// 9. Rechten: medewerker ziet sites waar hij verantwoordelijk voor is, niet die van anderen
const otherSite = await (async () => {
  await page.goto(BASE + "/werkplekken/webdesign?nieuw=1");
  const d = page.getByRole("dialog", { name: "Nieuwe website" });
  await d.getByLabel("Klant").selectOption({ label: COMPANY });
  await d.getByRole("textbox", { name: "Website", exact: true }).fill(`anders-${RUN}.nl`);
  await d.getByRole("button", { name: "Website toevoegen" }).click();
  await page.waitForURL(/\/werkplekken\/webdesign\/(?!portfolio|onderhoud)[^/?]+$/);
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
await emp.goto(BASE + "/werkplekken/webdesign?status=alle&q=" + RUN);
const et = emp.getByRole("table", { name: "Websites" });
await et.getByRole("link", { name: new RegExp(DOMAIN) }).waitFor();
assert.equal(await et.getByRole("link", { name: new RegExp(`anders-${RUN}`) }).count(), 0, "andermans website niet zichtbaar");
assert.equal((await emp.goto(BASE + otherSite)).status(), 404, "andermans website → 404");
await emp.goto(siteUrl);
assert.equal(await emp.getByRole("button", { name: "Website verwijderen" }).count(), 0, "medewerker verwijdert geen websites");
await empCtx.close();
ok("rechten: medewerker ziet alleen eigen websites, 404 op andere, geen verwijderknop");

// 10. Verwijderen → prullenbak → herstellen
await page.goto(siteUrl);
await main.getByRole("button", { name: "Website verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.waitForURL(/\/werkplekken\/webdesign$/);
assert.equal((await page.goto(siteUrl)).status(), 404);
await page.goto(BASE + "/prullenbak");
await page.getByRole("row", { name: new RegExp(DOMAIN) }).getByRole("button", { name: "Herstellen" }).click();
await toast(page, "hersteld");
await page.goto(siteUrl);
await page.getByRole("heading", { name: DOMAIN, level: 1 }).waitFor();
await page.getByRole("tab", { name: /Sitemap/ }).click();
assert.equal(await page.getByRole("list", { name: "Sitemap" }).getByRole("listitem").count(), 4, "sitemap bewaard");
ok(`website naar prullenbak en hersteld, met sitemap (${siteId})`);

// 11. Mobiel zonder horizontale scroll
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/werkplekken", "/werkplekken/webdesign", siteUrl.replace(/^https?:\/\/[^/]+/, ""), "/werkplekken/webdesign/onderhoud", "/werkplekken/webdesign/portfolio"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await shot(m, "12a-03-mobiel");
await mob.close();
ok("mobiel zonder horizontale scroll");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log(`Webdesign: alle stappen geslaagd (${siteId}).`);
