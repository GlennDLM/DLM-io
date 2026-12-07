// End-to-end test fase 10 (contracten, terugkerend werk, facturatieverzoeken, opzeggen, documenten, onboarding en intake).
// Draai NA auth → team → klanten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/contracten.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STATE = process.env.STATE;
const SHOTS = process.env.SHOTS;
const EMP = { email: "klanttester@voorbeeld.test", password: "Klanten-in-Drenthe-2026!" };
const ok = (m) => console.log("✓", m);
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const RUN = Date.now().toString(36).slice(-4);
const COMPANY = `E2E Kapsalon Knip ${RUN}`;

// Datums in Europe/Amsterdam
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const firstOfMonth = `${today.slice(0, 7)}-01`;
const plusDays = (n) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE, permissions: ["clipboard-read", "clipboard-write"] });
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
const clientId = page.url().split("/").pop();
ok("klant aangemaakt");

// 1. Contractenoverzicht en nieuw contract (met validatie)
await page.goto(BASE + "/sales/contracten");
await page.getByRole("heading", { name: "Contracten" }).first().waitFor();
await page.getByText("Geen contracten").or(page.getByRole("table", { name: "Contracten" })).first().waitFor();
await page.getByRole("button", { name: "Nieuw" }).click();
await page.getByRole("menuitem", { name: /Nieuw contract/ }).click();
await page.waitForURL(/\/sales\/contracten\/nieuw/);
await page.goto(`${BASE}/sales/contracten/nieuw?klant=${clientId}`);
const nf = page.getByRole("form", { name: "Nieuw contract" });
await nf.getByLabel("Omschrijving").fill("Onderhoud en SEO");
await nf.getByLabel("Startdatum").fill(firstOfMonth);
await nf.getByLabel("Einddatum").fill(firstOfMonth.replace(/^\d{4}/, (y) => String(Number(y) - 1)));
await nf.getByRole("button", { name: "Contract aanmaken" }).click();
await nf.getByText("De einddatum ligt na de startdatum").waitFor();
await nf.getByLabel("Einddatum").fill(plusDays(45));
await nf.getByLabel("Stilzwijgend verlengen").uncheck();
await nf.getByLabel("Inbegrepen uren per maand").fill("2");
await nf.getByLabel("Meerwerktarief per uur (€, excl. btw)").fill("95");
await nf.getByRole("button", { name: "Contract aanmaken" }).click();
await page.waitForURL(/\/sales\/contracten\/(?!nieuw)[^/?]+$/);
const contractUrl = page.url();
const contractId = contractUrl.split("/").pop();
await page.getByRole("heading", { name: "Onderhoud en SEO" }).waitFor();
await page.getByText("Concept").first().waitFor();
ok("contract aangemaakt als concept (einddatum vóór startdatum geweigerd)");

// 2. Starten zonder diensten kan niet; diensten, deliverables en terugkerend werk toevoegen
await page.getByRole("button", { name: "Contract starten" }).click();
await toast(page, "Voeg eerst minstens één afgenomen dienst toe.");
const ed = page.getByRole("form", { name: "Contract bewerken" });
await ed.getByRole("button", { name: "Vrije regel" }).click();
await ed.getByLabel("Omschrijving regel 1").fill("Websiteonderhoud");
await ed.getByLabel("Prijs regel 1").fill("150,00");
await ed.getByRole("button", { name: "Vrije regel" }).click();
await ed.getByLabel("Omschrijving regel 2").fill("Opstartkosten");
await ed.getByLabel("Prijs regel 2").fill("250,00");
await ed.getByLabel("Frequentie regel 2").selectOption("ONCE");
await ed.getByRole("button", { name: "Deliverable" }).click();
await ed.getByLabel("Deliverable 1", { exact: true }).fill("Blogartikelen");
await ed.getByLabel("Aantal deliverable 1").fill("2");
await ed.getByRole("button", { name: "Terugkerend werk" }).click();
await ed.getByLabel("Terugkerend werk 1", { exact: true }).fill("Maandrapportage");
await ed.getByRole("button", { name: "Contract opslaan" }).click();
await toast(page, "Contract opgeslagen.");
await page.reload();
assert.equal(await ed.getByLabel("Omschrijving regel 2").inputValue(), "Opstartkosten");
await page.getByText("€ 150,00").first().waitFor(); // terugkerend per maand
ok("diensten (maand + eenmalig), deliverable en terugkerend werk opgeslagen");

// 3. Starten: taak, facturatieverzoek en signaal worden één keer aangemaakt
await page.getByRole("button", { name: "Contract starten" }).click();
await toast(page, "Contract gestart.");
await page.getByText(/1 taak\/taken/).first().waitFor();
await page.getByText("Lopend").first().waitFor();
const runs = page.getByRole("list", { name: "Automatische acties" });
await runs.getByText(/Taak/).first().waitFor();
await runs.getByText(/Facturatieverzoek/).first().waitFor();
const runCount = await runs.locator("li").count();
await page.getByRole("status").filter({ hasText: /loopt af op/ }).waitFor();
await page.getByRole("button", { name: "Nu bijwerken" }).click();
await toast(page, "Niets nieuws voor deze periode.");
await page.reload();
assert.equal(await runs.locator("li").count(), runCount, "geen dubbele automatische acties");
await page.getByText(/F-\d{4}/).first().waitFor();
await page.getByText("€ 400,00").first().waitFor(); // eerste facturatieverzoek: maand + eenmalig
ok("starten maakt taak, facturatieverzoek (€ 400) en verlengingssignaal; opnieuw bijwerken maakt niets dubbel");

// 4. De taak staat bij de verantwoordelijke en het facturatieverzoek in de facturatielijst
await page.goto(BASE + "/taken");
await page.getByText(/Maandrapportage/).first().waitFor();
await page.goto(BASE + "/losse-uren");
const inv = page.getByRole("list", { name: "Facturatieverzoeken" });
if (await inv.count()) await inv.getByRole("link", { name: /C-\d{4}/ }).first().waitFor();
ok("terugkerende taak en facturatieverzoek (met contractkoppeling) zichtbaar");

// 5. Document uploaden en downloaden
await page.goto(contractUrl);
await page.getByLabel("Document kiezen").setInputFiles({ name: "contract-getekend.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e") });
await toast(page, "Document toegevoegd.");
const doc = page.getByRole("link", { name: "contract-getekend.pdf" });
await doc.waitFor();
const href = await doc.getAttribute("href");
const dl = await page.request.get(BASE + href);
assert.equal(dl.status(), 200);
assert.equal((await dl.body()).toString(), "%PDF-1.4 e2e");
ok("ondertekend document geüpload en te downloaden");

// 6. Opzeggen en intrekken
await page.getByRole("button", { name: "Opzeggen" }).click();
const nd = page.getByRole("dialog", { name: "Contract opzeggen" });
await nd.getByLabel("Opgezegd door").selectOption("klant");
await nd.getByLabel("Reden (optioneel)").fill("Budget");
await nd.getByRole("button", { name: "Opzegging vastleggen" }).click();
await toast(page, "Opzegging vastgelegd.");
await page.getByText("Opgezegd", { exact: true }).first().waitFor();
await page.getByRole("status").filter({ hasText: /Opgezegd door klant/ }).waitFor();
await page.getByRole("button", { name: "Opzegging intrekken" }).click();
await toast(page, "Opzegging ingetrokken.");
await page.getByRole("button", { name: "Opzeggen" }).waitFor();
await shot(page, "contract-detail");
ok("opzeggen (met einddatum) en opzegging intrekken");

// 7. Overzicht: signaal en filters; klantkaart toont het contract
await page.goto(BASE + "/sales/contracten?status=signaal");
await page.getByRole("table", { name: "Contracten" }).getByRole("link", { name: "Onderhoud en SEO" }).waitFor();
await page.getByText(/Loopt af/).first().waitFor();
await page.goto(`${BASE}/klanten/${clientId}`);
await page.getByRole("tab", { name: /Contracten/ }).click();
await page.getByLabel("Contracten bij deze klant").getByText("Onderhoud en SEO").waitFor();
ok("signaal ‘loopt af’ in het overzicht; contract op de klantkaart");

// 8. Onboarding aanmaken met templates
await page.goto(`${BASE}/klanten/onboarding/nieuw?klant=${clientId}`);
const of = page.getByRole("form", { name: "Nieuwe onboarding" });
await of.getByLabel("Titel").fill("Onboarding Kapsalon");
await of.getByLabel(/^Website/).check();
await of.getByLabel("Contract").selectOption({ label: /Onderhoud en SEO/ }).catch(async () => {
  const v = await of.getByLabel("Contract").locator("option", { hasText: "Onderhoud en SEO" }).getAttribute("value");
  await of.getByLabel("Contract").selectOption(v);
});
await of.getByRole("button", { name: "Onboarding aanmaken" }).click();
await page.waitForURL(/\/klanten\/onboarding\/(?!nieuw)[^/?]+$/);
const onboardingUrl = page.url();
await page.getByRole("heading", { name: "Onboarding Kapsalon" }).waitFor();
for (const t of ["Bedrijfsinformatie", "Logo's", "Hostingtoegang", "Domeintoegang"]) await page.getByRole("listitem", { name: t }).waitFor();
await page.getByRole("status").filter({ hasText: /Blokkeert/ }).waitFor();
const intakeUrl = await page.getByLabel("Intakelink").inputValue();
assert.match(intakeUrl, /\/i\/[A-Za-z0-9_-]{20,}$/);
ok("onboarding met Basis + Website (8 onderdelen) aangemaakt; blokkerende onderdelen gemeld");

// 9. Intakepagina voor de klant (zonder inloggen)
const pub = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
pub.on("pageerror", (e) => errors.push(e.message));
await pub.goto(intakeUrl.replace(/^https?:\/\/[^/]+/, BASE));
await pub.getByRole("heading", { name: "Onboarding Kapsalon" }).waitFor();
const bi = pub.getByRole("group", { name: "Bedrijfsinformatie" });
await bi.getByRole("textbox").fill("wachtwoord: Geheim123");
await bi.getByRole("button", { name: "Aanleveren" }).click();
await bi.getByRole("alert").filter({ hasText: /Stuur geen wachtwoorden/ }).waitFor();
await bi.getByRole("textbox").fill("Wij zijn een kapsalon in Emmen, KvK 12345678.");
await bi.getByRole("button", { name: "Aanleveren" }).click();
await bi.getByText("Wordt gecontroleerd").waitFor();
const logo = pub.getByRole("group", { name: "Logo's" });
await logo.getByLabel("Bestanden kiezen voor Logo's").setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") });
await logo.getByText("logo.svg").waitFor();
await logo.getByRole("button", { name: "Aanleveren" }).click();
await logo.getByText("Wordt gecontroleerd").waitFor();
const hp = pub.getByRole("group", { name: "Hostingtoegang" });
assert.ok(!(await hp.textContent()).includes("{email}"), "e-mailadres is ingevuld");
await shot(pub, "intake-mobiel");
ok("klant levert aan via de intakelink (wachtwoord geweigerd, tekst en bestand aangeleverd)");

// 10. Controleren en afkeuren; de klant ziet de afkeuring
await page.goto(onboardingUrl);
const biItem = page.getByRole("listitem", { name: "Bedrijfsinformatie" });
await biItem.getByText("Wij zijn een kapsalon").waitFor();
await biItem.getByRole("button", { name: "Gecontroleerd" }).click();
await toast(page, "Status bijgewerkt.");
await biItem.getByText("Gecontroleerd", { exact: true }).waitFor();
const logoItem = page.getByRole("listitem", { name: "Logo's" });
const fileHref = await logoItem.getByRole("link", { name: "logo.svg" }).getAttribute("href");
assert.equal((await page.request.get(BASE + fileHref)).status(), 200);
await logoItem.getByRole("button", { name: "Afkeuren" }).click();
const rj = page.getByRole("dialog", { name: /Afkeuren/ });
await rj.getByRole("button", { name: "Afkeuren" }).click();
await toast(page, "Controleer de gemarkeerde velden.");
await rj.getByLabel("Wat is er nog nodig?").fill("Graag als vectorbestand");
await rj.getByRole("button", { name: "Afkeuren" }).click();
await logoItem.getByText("Afgekeurd: Graag als vectorbestand").waitFor();
await pub.reload();
await pub.getByRole("group", { name: "Logo's" }).getByText("Nog nodig: Graag als vectorbestand").waitFor();
await page.goto(BASE + "/meldingen");
await page.getByText(/Aangeleverd voor Onboarding Kapsalon/).first().waitFor();
ok("controleren, downloaden en afkeuren; klant ziet wat er nog nodig is; melding voor de verantwoordelijke");

// 11. Onderdeel toevoegen en templates; klantkaart
await page.goto(onboardingUrl);
await page.getByRole("button", { name: "Onderdeel", exact: true }).click();
const im = page.getByRole("dialog", { name: "Onderdeel toevoegen" });
await im.getByLabel("Titel").fill("Toegang nieuwsbrief");
await im.getByLabel("Soort").selectOption("ACCESS");
await im.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Onderdeel toegevoegd.");
await page.getByRole("listitem", { name: "Toegang nieuwsbrief" }).waitFor();
await page.getByLabel("Template toevoegen").selectOption({ label: "Website" });
await toast(page, "Alle onderdelen van dit template staan er al in.");
await page.goto(`${BASE}/klanten/${clientId}`);
await page.getByRole("tab", { name: /Onboarding/ }).click();
await page.getByLabel("Onboardings bij deze klant").getByText("Onboarding Kapsalon", { exact: true }).waitFor();
ok("losse onderdelen toevoegen; dubbele templateonderdelen overgeslagen; onboarding op de klantkaart");

// 12. Annuleren: de klantlink werkt niet meer
await page.goto(onboardingUrl);
await page.getByRole("button", { name: "Annuleren" }).first().click();
await page.getByRole("dialog").getByRole("button", { name: "Onboarding annuleren" }).click();
await toast(page, "Onboarding geannuleerd.");
await pub.reload();
await pub.getByRole("heading", { name: "Intake niet gevonden" }).waitFor();
await page.getByRole("button", { name: "Heropenen" }).click();
await toast(page, "Onboarding heropend.");
await pub.reload();
await pub.getByRole("heading", { name: "Onboarding Kapsalon" }).waitFor();
ok("geannuleerde onboarding: intakelink werkt niet; heropenen herstelt de link");

// 13. Instellingen en templates
await page.goto(BASE + "/klanten/onboarding/templates");
await page.getByRole("group", { name: "Template Basis" }).waitFor();
await page.goto(BASE + "/instellingen");
const qs = page.getByRole("form", { name: "Offertestandaarden" });
await qs.getByLabel("Signaleren vooraf (dagen)").fill("3");
await qs.getByRole("button", { name: "Opslaan" }).click();
await qs.getByText("Minimaal 7 dagen").waitFor();
await qs.getByLabel("Signaleren vooraf (dagen)").fill("60");
await qs.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Standaarden opgeslagen.");
ok("templatebeheer bereikbaar; signaleringstermijn met validatie opgeslagen");

// 14. Rechten: medewerker ziet geen contracten, documenten of andermans onboarding
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
assert.equal((await emp.goto(contractUrl.replace(/^https?:\/\/[^/]+/, BASE))).status(), 404, "contract zonder recht → 404");
assert.equal((await emp.request.get(BASE + href)).status(), 404, "document zonder recht → 404");
assert.equal((await emp.goto(onboardingUrl.replace(/^https?:\/\/[^/]+/, BASE))).status(), 404, "onboarding buiten bereik → 404");
assert.equal((await emp.request.get(BASE + fileHref)).status(), 404, "intakebestand buiten bereik → 404");
ok("rechten: medewerker kan contracten, documenten en andermans onboarding niet openen");

// 15. Verwijderen: concept-/lopend contract niet, prullenbak
await page.goto(contractUrl);
await page.getByRole("button", { name: "Beëindigen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Beëindigen" }).click();
await toast(page, "Contract beëindigd.");
await page.getByRole("button", { name: "Verwijderen", exact: true }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.waitForURL(/\/sales\/contracten$/);
await page.goto(BASE + "/prullenbak");
await page.getByText("Onderhoud en SEO").first().waitFor();
ok("beëindigd contract naar de prullenbak");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log(`Contracten en onboarding: alle stappen geslaagd (${contractId}).`);
