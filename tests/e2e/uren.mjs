// End-to-end test fase 7 (urenregistratie, losse uren, facturatievoorbereiding, agenda, teamplanning).
// Draai NA auth → team → klanten → taken → projecten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/uren.mjs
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
const ams = (d = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date(Date.now() + d * 86_400_000));
const nextMonday = () => { const t = new Date(`${ams()}T00:00:00Z`); const dow = (t.getUTCDay() + 6) % 7; return new Date(t.getTime() + (7 - dow) * 86_400_000).toISOString().slice(0, 10); };
const pick = async (sel, re) => {
  const value = await sel.locator("option").evaluateAll((opts, src) => opts.find((o) => new RegExp(src).test(o.textContent))?.value, re.source);
  assert.ok(value, `optie ${re} niet gevonden`);
  await sel.selectOption(value);
};

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();

await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();

// 1. Medewerker boekt uren op een taak (validatie; taak bepaalt project en klant)
await emp.goto(BASE + "/uren");
await emp.getByRole("button", { name: "Uren boeken" }).first().click();
let dlg = emp.getByRole("dialog", { name: "Uren boeken" });
await dlg.getByLabel("Tijd").fill("abc");
await dlg.getByLabel("Omschrijving").fill("Posts ingepland");
await dlg.getByRole("button", { name: "Boeken" }).click();
await dlg.getByText("Vul de tijd in, bijv. 1,5 of 1:30").waitFor();
await dlg.getByLabel("Tijd").fill("1:30");
await pick(dlg.getByLabel("Taak"), /Social posts december/);
assert.ok(await dlg.getByLabel("Klant").isDisabled(), "klant volgt uit de taak");
await dlg.getByLabel("Type werk").selectOption({ label: "Content" });
await dlg.getByRole("button", { name: "Boeken" }).click();
await toast(emp, "1,5 uur geboekt.");
const today = emp.getByRole("list", { name: /^Uren / }).filter({ hasText: "Posts ingepland" });
await today.getByText("Ter goedkeuring").waitFor();
await today.getByText("Studio Oost").waitFor();
ok("uren boeken op een taak: validatie, klant volgt uit de taak, ter goedkeuring");

// 2. Timer in de bovenbalk
await emp.getByRole("button", { name: "Timer starten" }).click();
await emp.getByRole("dialog", { name: "Timer starten" }).getByLabel(/Waar werk je aan/).fill("Overleg planning");
await emp.getByRole("dialog", { name: "Timer starten" }).getByRole("button", { name: "Starten" }).click();
await toast(emp, "Timer loopt.");
await emp.getByRole("button", { name: /^Timer loopt: 0:00:\d\d$/ }).click();
await emp.getByRole("dialog", { name: "Timer stoppen" }).getByRole("button", { name: "Stoppen en opslaan" }).click();
await toast(emp, "geboekt.");
await emp.getByRole("button", { name: "Timer starten" }).waitFor();
await emp.getByText("Overleg planning").waitFor();
ok("timer starten en stoppen slaat een registratie op");

// 3. Losse uren indienen (met prijsafspraak) en een interne die nog ingedeeld moet worden
await emp.goto(BASE + "/losse-uren?nieuw=1");
dlg = emp.getByRole("dialog", { name: "Losse uren registreren" });
await dlg.getByLabel("Uren").fill("0:45");
await dlg.getByLabel("Klant").selectOption({ label: "Studio Oost" });
await dlg.getByLabel("Uitgevoerde werkzaamheden").fill("Openingstijden op de website aangepast");
await dlg.getByLabel("Waarom los werk?").fill("Buiten het project");
await dlg.getByLabel("Er is vooraf een prijsafspraak gemaakt").check();
await dlg.getByRole("button", { name: "Indienen" }).click();
await dlg.getByText("Beschrijf de gemaakte prijsafspraak").waitFor();
await dlg.getByLabel("Welke afspraak?").fill("Max. 1 uur tegen uurtarief");
await dlg.getByRole("button", { name: "Indienen" }).click();
await toast(emp, "L-0001 ingediend");
await emp.getByRole("button", { name: "Losse uren registreren" }).click();
dlg = emp.getByRole("dialog", { name: "Losse uren registreren" });
await dlg.getByLabel("Uren").fill("0,5");
await dlg.getByLabel("Uitgevoerde werkzaamheden").fill("Banner aangepast voor beurs");
await dlg.getByRole("button", { name: "Indienen" }).click();
await toast(emp, "L-0002 ingediend");
assert.equal(await emp.getByText("€").count(), 0, "medewerker ziet geen bedragen");
ok("losse uren indienen (prijsafspraak verplicht toegelicht); intern zonder klant kan ook");

// 4. Tarieven instellen (centraal + afwijkend per klant)
await page.goto(BASE + "/tarieven");
for (const [name, amount, def] of [["Standaard", "85", true], ["Webdevelopment", "95", false]]) {
  await page.getByRole("button", { name: "Tarief" }).click();
  dlg = page.getByRole("dialog", { name: "Nieuw tarief" });
  await dlg.getByLabel("Naam").fill(name);
  await dlg.getByLabel("Uurtarief (€, excl. btw)").fill(amount);
  if (def) await dlg.getByLabel("Standaardtarief").check(); else await dlg.getByLabel("Standaardtarief").uncheck();
  await dlg.getByRole("button", { name: "Opslaan" }).click();
  await toast(page, "Tarief opgeslagen.");
}
await page.getByRole("list", { name: "Uurtarieven" }).getByText("Webdevelopment").waitFor();
await page.getByLabel("Tarief voor Studio Oost").locator("option", { hasText: "Webdevelopment" }).waitFor({ state: "attached" });
await pick(page.getByLabel("Tarief voor Studio Oost"), /Webdevelopment/);
await toast(page, "Klanttarief opgeslagen.");
ok("tarieven centraal en per klant");

// 5. Arshed: melding, info opvragen, medewerker vult aan
await page.goto(BASE + "/");
await page.getByRole("button", { name: /Meldingen \(\d+ ongelezen\)/ }).click();
await page.getByText(/Losse uren van Klant Tester: 0,75 uur · Studio Oost/).waitFor();
await page.keyboard.press("Escape");
await page.goto(BASE + "/losse-uren");
await page.getByRole("button", { name: /Banner aangepast voor beurs/ }).click();
dlg = page.getByRole("dialog", { name: /L-0002/ });
await dlg.getByLabel("Aanvullende informatie opvragen").check();
await dlg.getByRole("button", { name: "Verwerken" }).click();
await dlg.getByText("Beschrijf welke informatie ontbreekt").waitFor();
await dlg.getByLabel("Welke informatie ontbreekt?").fill("Voor welke klant was dit?");
await dlg.getByRole("button", { name: "Verwerken" }).click();
await toast(page, "Verwerkt.");
await emp.goto(BASE + "/losse-uren");
await emp.getByText("Gevraagd: Voor welke klant was dit?").waitFor();
await emp.getByRole("button", { name: /Banner aangepast voor beurs/ }).click();
await emp.getByRole("button", { name: "Aanvullen" }).click();
dlg = emp.getByRole("dialog", { name: /L-0002 aanpassen/ });
await dlg.getByLabel("Klant").selectOption({ label: "Studio Oost" });
await dlg.getByRole("button", { name: "Aanvullen en opnieuw indienen" }).click();
await toast(emp, "Losse uren bijgewerkt.");
ok("info opvragen met verplichte toelichting; medewerker vult aan en dient opnieuw in");

// 6. Goedkeuren als declarabel, met correctie (historie blijft zichtbaar) en klanttarief
await page.goto(BASE + "/losse-uren");
await page.getByRole("button", { name: /Openingstijden op de website aangepast/ }).click();
dlg = page.getByRole("dialog", { name: /L-0001/ });
await dlg.getByLabel("Goedkeuren als declarabel").check();
assert.match(await dlg.getByLabel("Uurtarief").locator("option:checked").innerText(), /Webdevelopment/, "klanttarief voorgeselecteerd");
await dlg.getByLabel("Te factureren uren").fill("1:00");
await dlg.getByRole("button", { name: "Verwerken" }).click();
await toast(page, "Verwerkt.");
await page.getByRole("button", { name: /Banner aangepast voor beurs/ }).click();
dlg = page.getByRole("dialog", { name: /L-0002/ });
await dlg.getByLabel("Goedkeuren als declarabel").check();
await dlg.getByRole("button", { name: "Verwerken" }).click();
await toast(page, "Verwerkt.");
await page.goto(BASE + "/losse-uren?tab=alle");
await page.getByRole("button", { name: /Openingstijden op de website aangepast/ }).click();
await page.getByRole("list", { name: "Historie" }).getByText(/Ingediend → Goedgekeurd|Status: Ingediend → Goedgekeurd/).waitFor();
await page.keyboard.press("Escape");
ok("goedkeuren als declarabel met klanttarief en gecorrigeerde uren, met historie");

// 7. Facturatieverzoek: per klant en maand, apart per tarief, nooit dubbel
await page.goto(BASE + "/losse-uren?tab=goedgekeurd");
const group = page.getByRole("list", { name: "Te factureren per klant" }).getByRole("listitem").filter({ hasText: "Studio Oost" });
await group.getByText("Totaal excl. btw").waitFor();
await group.getByText("1,5 u · € 142,50").waitFor(); // (1:00 + 0:30) × € 95
await group.getByRole("button", { name: /Facturatieverzoek maken/ }).click();
await toast(page, "F-0001 aangemaakt.");
await page.getByRole("list", { name: "Te factureren per klant" }).waitFor({ state: "detached" }); // uren niet nogmaals te factureren
const req = page.getByRole("list", { name: "Facturatieverzoeken" }).getByRole("listitem").filter({ hasText: "F-0001" });
await req.getByText("€ 142,50").waitFor();
await req.getByRole("button", { name: "Gefactureerd" }).click();
await toast(page, "Status bijgewerkt.");
await req.getByText("Gefactureerd", { exact: true }).waitFor();
await shot(page, "f7-01-losse-uren");
await emp.goto(BASE + "/losse-uren");
await emp.getByText("Gefactureerd", { exact: true }).first().waitFor();
assert.equal(await emp.getByText("€").count(), 0, "medewerker ziet ook na facturatie geen bedragen");
ok("facturatieverzoek per klant/maand (bedrag per tarief), uren niet dubbel te factureren; medewerker ziet alleen de status");

// 8. Uren goedkeuren en afkeuren (met reden); medewerker past aan
await page.goto(BASE + "/uren/goedkeuren");
const grp = page.getByRole("list", { name: "Uren van Klant Tester" });
await grp.getByText("Posts ingepland").waitFor();
await page.getByRole("button", { name: "Overleg planning afkeuren" }).click();
dlg = page.getByRole("dialog", { name: "Registratie afkeuren" });
await dlg.getByRole("button", { name: "Afkeuren" }).click();
await dlg.getByText("Geef aan waarom de uren worden afgekeurd").waitFor();
await dlg.getByLabel("Reden").fill("Graag aan het project koppelen");
await dlg.getByRole("button", { name: "Afkeuren" }).click();
await toast(page, "1 registratie afgekeurd.");
await page.getByRole("button", { name: "Posts ingepland goedkeuren" }).click();
await toast(page, "1 registratie goedgekeurd.");
await page.getByText("Alles is beoordeeld").waitFor();
await emp.goto(BASE + "/uren");
await emp.getByText("Afgekeurd: Graag aan het project koppelen").waitFor();
assert.equal(await emp.getByRole("button", { name: "Posts ingepland bewerken" }).count(), 0, "goedgekeurde uren niet meer te wijzigen");
await emp.getByRole("button", { name: "Overleg planning bewerken" }).click();
dlg = emp.getByRole("dialog", { name: "Uren bewerken" });
await pick(dlg.getByLabel("Project"), /Website Studio Oost/);
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(emp, "Uren bijgewerkt.");
await emp.getByRole("list", { name: /^Uren / }).filter({ hasText: "Overleg planning" }).getByText("Ter goedkeuring").waitFor();
await shot(emp, "f7-02-mijn-uren");
ok("goedkeuren en afkeuren met reden; afgekeurde uren aanpassen gaat opnieuw ter goedkeuring");

// 9. Geregistreerde uren op taak en project
await page.goto(BASE + "/projecten");
await page.getByRole("link", { name: /Website Studio Oost/ }).click();
await page.getByText(/^1:30 uur|^0:0\d uur|uur \(\d+% van budget\)/).first().waitFor();
ok("geregistreerde uren zichtbaar op het project");

// 10. Agenda: verlof (medewerker), shoot met uitnodiging (beheerder), teamagenda
const mon = nextMonday();
const tue = new Date(new Date(`${mon}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
await emp.goto(BASE + `/agenda?datum=${mon}`);
await emp.getByRole("button", { name: "Agenda-item", exact: true }).click();
dlg = emp.getByRole("dialog", { name: "Nieuw agenda-item" });
await dlg.getByRole("radio", { name: "Verlof" }).click();
await dlg.getByLabel("Van").fill(mon);
await dlg.getByLabel("Tot en met").fill(tue);
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(emp, "Agenda bijgewerkt.");
await emp.getByRole("list", { name: /maandag/ }).getByText("Verlof").waitFor();
await page.goto(BASE + `/agenda?datum=${mon}`);
await page.getByRole("button", { name: "Agenda-item", exact: true }).click();
dlg = page.getByRole("dialog", { name: "Nieuw agenda-item" });
await dlg.getByRole("radio", { name: "Shoot / opname" }).click();
await dlg.getByLabel("Titel").fill("Productshoot Studio Oost");
await dlg.getByLabel("Datum").fill(mon);
await dlg.getByLabel("Begin").fill("13:00");
await dlg.getByLabel("Eind").fill("16:00");
await dlg.getByLabel("Locatie").fill("Emmen");
await dlg.getByLabel("Klant Tester").check();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Agenda bijgewerkt.");
await page.getByRole("list", { name: /maandag/ }).getByText("Productshoot Studio Oost").waitFor();
await page.goto(BASE + `/agenda?datum=${mon}&agenda=team`);
await page.getByRole("list", { name: /maandag/ }).getByText("Klant Tester: verlof").waitFor();
await shot(page, "f7-03-agenda");
await emp.goto(BASE + "/meldingen");
await emp.getByText("Test Beheerder heeft je uitgenodigd: Productshoot Studio Oost").waitFor();
await page.goto(BASE + `/agenda?datum=${mon}&weergave=maand`);
await page.getByRole("button", { name: /Productshoot Studio Oost/ }).first().waitFor();
ok("agenda: verlof, shoot met uitnodiging en melding, teamagenda, week- en maandweergave");

// 11. Teamplanning: verlof telt mee in de capaciteit
await page.goto(BASE + `/teamplanning?week=${mon}`);
const row = page.getByRole("row").filter({ hasText: "Klant Tester" });
await row.getByText("2 dagen afwezig").waitFor();
await shot(page, "f7-04-teamplanning");
ok("teamplanning: capaciteit per medewerker met verlof, belasting en vakgebieden");

// 12. Mobiel: geen horizontale scroll
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/uren", "/uren/goedkeuren", "/losse-uren?tab=alle", "/agenda", "/agenda?weergave=maand", "/teamplanning", "/tarieven"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await mob.close();
ok("mobiel zonder horizontale scroll (uren, goedkeuren, losse uren, agenda, teamplanning, tarieven)");

await empCtx.close();
assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-7-tests geslaagd.");
