// End-to-end test fase 9 (diensten, leads, pipeline, kansen, offertebouwer, PDF, digitale acceptatie, omzetten).
// Draai NA auth → team → klanten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/sales.mjs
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
const SERVICE = `E2E Website Basis ${RUN}`;
const COMPANY = `E2E Bakkerij De Korst ${RUN}`;
const KVK = String(10000000 + (Date.now() % 89999999)).slice(0, 8);

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("[browser]", m.text().slice(0, 300)); });
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();

// 1. Dienstenbibliotheek: dienst met staffel toevoegen
await page.goto(BASE + "/sales/diensten");
await page.getByRole("heading", { name: /Diensten/ }).first().waitFor();
await page.getByRole("button", { name: /Dienst toevoegen/ }).first().click();
const dlg = page.getByRole("dialog");
await dlg.getByLabel("Dienstnaam").fill(SERVICE);
await dlg.getByLabel("Categorie").fill("Websites");
await dlg.getByLabel("Verkoopprijs (€, excl. btw)").fill("1.500,00");
await dlg.getByLabel("Staffels (optioneel)").fill("tien voor weinig");
await dlg.getByRole("button", { name: /opslaan|toevoegen/i }).last().click();
await dlg.getByText(/klopt niet/).first().waitFor();
await dlg.getByLabel("Staffels (optioneel)").fill("3: 1.200,00");
await dlg.getByRole("button", { name: /opslaan|toevoegen/i }).last().click();
await toast(page, "Dienst toegevoegd.");
await page.getByText(SERVICE).first().waitFor();
ok("dienst met staffel toegevoegd (ongeldige staffel wordt geweigerd)");

// 2. Pipeline: standaardfases, nieuwe lead via snelle actie
await page.goto(BASE + "/");
await page.getByRole("button", { name: "Nieuw" }).click();
await page.getByRole("menuitem", { name: /Nieuwe lead/ }).click();
await page.waitForURL(/\/sales\/pipeline\?nieuw=1/);
const board = page.getByRole("region", { name: "Pipeline" });
for (const s of ["Nieuwe lead", "Offerte verstuurd", "Akkoord", "Verloren of gestopt"]) await board.getByRole("region", { name: s }).or(board.locator(`section[aria-label="${s}"]`)).first().waitFor();
const ld = page.getByRole("dialog");
await ld.getByLabel("Interesse").fill("E2E Webshop");
await ld.getByRole("button", { name: "Lead aanmaken" }).click();
await ld.getByText(/bedrijfsnaam of contactpersoon|bedrijf of contact/i).first().waitFor();
await ld.getByLabel("Bedrijfsnaam").fill(COMPANY);
await ld.getByLabel("Contactpersoon").fill("Jan Korst");
await ld.getByLabel("E-mailadres").fill("jan@korst.test");
await ld.getByLabel("KvK-nummer").fill(KVK);
await ld.getByLabel("Verwachte waarde (€, excl. btw)").fill("4.000");
await ld.getByRole("button", { name: "Lead aanmaken" }).click();
await page.waitForURL(/\/sales\/leads\/[^/?]+$/);
const leadUrl = page.url();
await page.getByRole("heading", { name: "E2E Webshop" }).waitFor();
ok("lead aanmaken met validatie, vanuit de snelle actie");

// 3. Activiteit vastleggen
await page.getByLabel("Wat is er besproken?").fill("Gebeld: wil graag een offerte voor een webshop.");
await page.getByRole("button", { name: "Vastleggen" }).click();
await toast(page, "Vastgelegd in de historie.");
await page.getByText("wil graag een offerte").first().waitFor();
ok("activiteit vastgelegd in de leadhistorie");

// 4. Pipeline: verplaatsen; verloren vraagt om een reden
await page.goto(BASE + "/sales/pipeline");
await page.getByLabel("Fase van E2E Webshop").first().selectOption({ label: "Kennismaking geweest" });
await toast(page, "E2E Webshop → Kennismaking geweest");
await page.getByLabel("Fase van E2E Webshop").first().selectOption({ label: "Verloren of gestopt" });
const lost = page.getByRole("dialog", { name: /Waarom verloren/ });
await lost.getByRole("button", { name: "Opslaan" }).click();
await lost.getByText("Geef een reden op").waitFor();
await lost.getByRole("button", { name: "Annuleren" }).click();
assert.equal(await page.getByLabel("Fase van E2E Webshop").first().inputValue() !== "", true);
ok("lead verplaatst in de pipeline; verloren vereist een reden");

// 5. Offerte maken vanuit de lead
await page.goto(leadUrl);
await page.getByRole("link", { name: "Offerte maken" }).click();
await page.waitForURL(/\/sales\/offertes\/nieuw\?lead=/);
assert.equal(await page.getByLabel("Ter attentie van").inputValue(), "Jan Korst", "contactpersoon overgenomen");
await page.getByLabel("Titel van de offerte").fill("Webshop en hosting");
await page.getByRole("button", { name: "Offerte aanmaken" }).click();
await page.waitForURL(/\/sales\/offertes\/(?!nieuw)[^/?]+$/);
const quoteUrl = page.url();
const quoteId = quoteUrl.split("/").pop();

// Regels: dienst (staffel), eigen maandelijkse regel en een optionele regel
await page.getByLabel("Dienst toevoegen").selectOption({ label: `${SERVICE} – € 1.500,00/stuk` }).catch(async () => {
  const opt = await page.getByLabel("Dienst toevoegen").locator("option", { hasText: SERVICE }).getAttribute("value");
  await page.getByLabel("Dienst toevoegen").selectOption(opt);
});
await page.getByLabel("Aantal regel 1").fill("3");
await page.getByText("staffel € 1.200,00").waitFor();
await page.getByRole("button", { name: "Eigen regel" }).click();
await page.getByLabel("Omschrijving regel 2").fill("Hosting en onderhoud");
await page.getByLabel("Prijs regel 2").fill("50,00");
await page.getByLabel("Frequentie regel 2").selectOption("MONTHLY");
await page.getByRole("button", { name: "Eigen regel" }).click();
await page.getByLabel("Omschrijving regel 3").fill("Fotoshoot producten");
await page.getByLabel("Prijs regel 3").fill("400,00");
await page.locator("tr", { has: page.getByLabel("Omschrijving regel 3") }).getByLabel("Optioneel").check();
const totals = page.getByLabel("Totalen");
await totals.getByText("€ 3.600,00").first().waitFor(); // 3 × 1.200 eenmalig
await totals.getByText("€ 4.356,00").first().waitFor(); // incl. 21% btw
await totals.getByText("€ 4.200,00").first().waitFor(); // eerste jaar: 3.600 + 12 × 50
await page.getByRole("button", { name: "Opslaan" }).first().click();
await toast(page, "Offerte opgeslagen.");
ok("offertebouwer: dienst met staffel, maandelijkse en optionele regel, live totalen");
await shot(page, "offerte-bouwer");

// 6. Versturen (super admin mag zelf goedkeuren) en klantlink
await page.getByRole("button", { name: "Versturen" }).click();
await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Versturen" }).click();
await toast(page, "Offerte klaar om te delen");
await page.getByText(/Verstuurd op/).waitFor();
const publicUrl = await page.getByRole("link", { name: /Klantweergave/ }).getAttribute("href");
assert.match(publicUrl, /\/o\/[A-Za-z0-9_-]{20,}$/);
ok("offerte verstuurd; versie bevroren en klantlink beschikbaar");

// PDF (medewerker en klant)
const pdf = await page.request.get(`${BASE}/sales/offertes/${quoteId}/pdf`);
assert.equal(pdf.status(), 200);
assert.equal(pdf.headers()["content-type"], "application/pdf");
assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
ok("PDF-export van de offerte");

// 7. Klant: bekijken (zonder in te loggen), optie kiezen en digitaal accepteren
const pubCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pub = await pubCtx.newPage();
pub.on("pageerror", (e) => errors.push(e.message));
const path = new URL(publicUrl).pathname;
await pub.goto(BASE + path);
await pub.getByRole("heading", { name: "Webshop en hosting" }).waitFor();
await pub.getByText("Hosting en onderhoud").first().waitFor();
const ppdf = await pub.request.get(`${BASE}${path}/pdf`);
assert.equal(ppdf.headers()["content-type"], "application/pdf");
await pub.getByRole("button", { name: "Offerte accepteren" }).click();
await pub.getByText(/Ga akkoord|volledige naam/).first().waitFor();
await pub.getByLabel("Fotoshoot producten").check();
await pub.getByLabel("Totaal van je keuze").getByText("€ 4.000,00").first().waitFor();
await pub.getByLabel("Je volledige naam").fill("Jan Korst");
await pub.getByLabel("Functie (optioneel)").fill("Eigenaar");
await pub.getByLabel(/Ik ga akkoord/).check();
await pub.getByRole("button", { name: "Offerte accepteren" }).click();
await pub.getByText(/Geaccepteerd door/).waitFor();
await pub.getByText("Gekozen optie").waitFor();
assert.equal(await pub.getByRole("button", { name: "Offerte accepteren" }).count(), 0);
await shot(pub, "offerte-klant-geaccepteerd");
ok("klant bekijkt (mobiel), kiest een optie en accepteert digitaal");

// 8. Medewerker ziet acceptatie, historie en bevroren versies; lead staat op Akkoord
await page.goto(quoteUrl);
await page.getByText(/Geaccepteerd/).first().waitFor();
const hist = page.getByLabel("Offertehistorie");
for (const t of ["verstuurd", "Bekeken door de klant", "Geaccepteerd door Jan Korst"]) await hist.getByText(t, { exact: false }).first().waitFor();
assert.equal(await page.getByLabel("Versies").getByRole("link", { name: "PDF" }).count(), 2, "verstuurde en geaccepteerde versie bewaard");
assert.equal(await page.getByLabel("Omschrijving regel 1").count(), 0, "geaccepteerde offerte is niet meer bewerkbaar");
await page.goto(leadUrl);
assert.equal(await page.getByRole("navigation", { name: "Pipelinefase" }).locator('[aria-current="step"]').textContent(), "Akkoord");
ok("acceptatie in de historie, versies bewaard, lead naar Akkoord");

// 9. Omzetten naar klant; tweede lead met hetzelfde KvK-nummer wordt gekoppeld (geen dubbel dossier)
await page.getByRole("button", { name: "Omzetten naar klant" }).click();
await page.getByRole("button", { name: "Omzetten", exact: true }).click();
await toast(page, `Klant ${COMPANY}`);
await page.goto(BASE + "/sales/pipeline?nieuw=1");
await ld.getByLabel("Interesse").fill("E2E Tweede vraag");
await ld.getByLabel("Bedrijfsnaam").fill(COMPANY.toUpperCase());
await ld.getByLabel("KvK-nummer").fill(KVK);
await ld.getByRole("button", { name: "Lead aanmaken" }).click();
await page.waitForURL(/\/sales\/leads\/[^/?]+$/);
await page.getByRole("button", { name: "Omzetten naar klant" }).click();
await page.getByRole("button", { name: "Omzetten", exact: true }).click();
await toast(page, "er is geen tweede dossier gemaakt");
await page.goto(BASE + "/klanten?q=" + encodeURIComponent(COMPANY));
await page.getByRole("link", { name: COMPANY }).first().waitFor();
assert.equal(await page.getByRole("link", { name: new RegExp(COMPANY, "i") }).count(), 1, "één klantdossier");
ok("lead omgezet naar klant; dubbele lead wordt aan hetzelfde dossier gekoppeld");

// 10. Klantkaart: tab Sales met de offerte; project vanuit de offerte
await page.getByRole("link", { name: COMPANY }).first().click();
await page.getByRole("tab", { name: /Sales/ }).click();
await page.getByLabel("Offertes bij deze klant").getByText("Webshop en hosting").waitFor();
await page.getByLabel("Kansen bij deze klant").getByText("E2E Webshop").waitFor();
await page.goto(quoteUrl);
await page.getByRole("button", { name: "Overdragen naar uitvoering" }).click();
await page.waitForURL(/\/klanten\/onboarding\/[^/?]+/);
await page.getByRole("heading", { name: "Onboarding Webshop en hosting" }).first().waitFor();
await page.getByRole("link", { name: "Webshop en hosting" }).first().waitFor(); // gekoppeld project
// Nogmaals overdragen maakt niets dubbel
await page.goto(quoteUrl);
await page.getByRole("button", { name: "Overdragen naar uitvoering" }).click();
await page.getByText(/project bestond al/).first().waitFor();
ok("klantkaart toont kansen en offertes; overdracht maakt project en onboarding (idempotent)");

// 11. Kans signaleren bij bestaande klant
await page.goto(BASE + "/sales/pipeline?nieuw=1");
await ld.getByRole("radio", { name: "Kans bij bestaande klant" }).click();
await ld.getByRole("textbox", { name: /^Kans/ }).fill("E2E Social media beheer");
await ld.getByRole("button", { name: "Kans signaleren" }).click();
await ld.getByText(/klant/i).first().waitFor();
const clientOpt = await ld.getByLabel("Klant").locator("option", { hasText: COMPANY }).first().getAttribute("value");
await ld.getByLabel("Klant").selectOption(clientOpt);
await ld.getByRole("button", { name: "Kans signaleren" }).click();
await page.waitForURL(/\/sales\/leads\/[^/?]+$/);
await page.getByText("Kans", { exact: true }).first().waitFor();
ok("commerciële kans bij bestaande klant gesignaleerd");

// Verwijderen en herstellen via de prullenbak
await page.getByRole("button", { name: "Lead verwijderen" }).click();
await page.getByRole("button", { name: /^Verwijderen$/ }).click();
await toast(page, "Naar de prullenbak verplaatst.");
await page.goto(BASE + "/prullenbak");
const trashRow = page.getByRole("row", { name: /E2E Social media beheer/ });
await trashRow.getByText("Lead").waitFor();
await trashRow.getByRole("button", { name: "Herstellen" }).click();
await toast(page, "hersteld");
await page.goto(BASE + "/sales/leads");
await page.getByRole("link", { name: "E2E Social media beheer" }).first().waitFor();
ok("lead naar de prullenbak en weer hersteld");

// 12. Instellingen: offertestandaarden
await page.goto(BASE + "/instellingen");
const qs = page.getByRole("form", { name: "Offertestandaarden" });
await qs.getByLabel("IBAN").fill("NL00 TEST");
await qs.getByRole("button", { name: "Opslaan" }).click();
await qs.getByText("Ongeldig IBAN").waitFor();
await qs.getByLabel("IBAN").fill("NL91 ABNA 0417 1643 00");
await qs.getByLabel("Geldigheid (dagen)").fill("21");
await qs.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Standaarden opgeslagen.");
ok("offertestandaarden (IBAN, geldigheid) opslaan met validatie");

// 13. Rechten: medewerker ziet eigen leads, geen offertes en kan geen diensten beheren
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
await emp.goto(BASE + "/sales/diensten");
await emp.getByText(SERVICE).first().waitFor();
assert.equal(await emp.getByRole("button", { name: /Dienst toevoegen/ }).count(), 0, "geen beheer");
await emp.goto(BASE + "/sales/pipeline");
assert.equal(await emp.getByText("E2E Webshop").count(), 0, "leads van een ander zijn niet zichtbaar");
const r404 = await emp.goto(BASE + quoteUrl.replace(BASE, ""));
assert.equal(r404.status(), 404, "offertes zonder recht → 404");
const leak = await emp.request.get(`${BASE}/sales/offertes/${quoteId}/pdf`);
assert.equal(leak.status(), 404, "PDF zonder recht niet op te vragen");
ok("rechten: medewerker ziet alleen eigen leads, geen offertes, geen dienstbeheer");

// 14. Zoeken (Ctrl+K) vindt offertes
await page.goto(BASE + "/");
await page.getByRole("heading", { name: /^Goede(morgen|middag|navond), / }).waitFor();
const searchBox = page.getByLabel("Zoeken", { exact: true });
for (let i = 0; i < 10 && !(await searchBox.isVisible()); i++) { await page.keyboard.press("Control+k"); await page.waitForTimeout(300); }
await searchBox.fill("Webshop en hosting");
await page.getByRole("dialog").getByText(/Offerte · O-\d+/).first().waitFor();
ok("Ctrl+K vindt offertes");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase 9-tests geslaagd.");
