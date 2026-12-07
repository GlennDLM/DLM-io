// End-to-end test fase 6 (projectmanagement).
// Draai NA auth → team → klanten → taken (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/projecten.mjs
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
const amsterdam = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date(Date.now() + d * 86_400_000));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();

// 1. Project vanuit template "Website"
await page.goto(BASE + "/projecten");
await page.getByRole("button", { name: "Nieuw project" }).click();
let dlg = page.getByRole("dialog", { name: "Nieuw project" });
await dlg.getByLabel("Template").selectOption({ label: "Website" });
await dlg.getByText("Fases: Intake → Ontwerp → Development → Feedback → Livegang").waitFor();
assert.equal(await dlg.getByLabel("Projecttype").inputValue(), "Website");
await dlg.getByLabel("Projectnaam").fill("Website Studio Oost");
await dlg.getByLabel("Klant").selectOption({ label: "Studio Oost" });
await dlg.getByLabel("Status").selectOption({ label: "Lopend" });
await dlg.getByLabel("Startdatum").fill(amsterdam(5));
await dlg.getByLabel("Deadline").fill(amsterdam(1));
await dlg.getByRole("button", { name: "Project aanmaken" }).click();
await dlg.getByText("De deadline ligt voor de startdatum").waitFor();
await dlg.getByLabel("Startdatum").fill(amsterdam(0));
await dlg.getByLabel("Deadline").fill(amsterdam(30));
await dlg.getByLabel("Urenbudget").fill("40");
await dlg.getByLabel("Projectbudget (€, excl. btw)").fill("4.500");
await dlg.getByLabel("Briefing").fill("Nieuwe website met portfolio en contactformulier.");
await dlg.getByRole("button", { name: "Project aanmaken" }).click();
await page.getByRole("heading", { name: "Website Studio Oost", level: 1 }).waitFor();
const projectUrl = page.url();
const phases = page.getByRole("list", { name: "Fases" });
for (const f of ["Intake", "Ontwerp", "Development", "Feedback", "Livegang"]) await phases.getByText(f, { exact: true }).waitFor();
await phases.getByText("Huidige fase").waitFor();
await page.getByText("€ 4.500,00").or(page.getByText("€ 4.500,00")).first().waitFor();
await page.getByText("40 uur").waitFor();
ok("project vanuit template: fases klaargezet, validatie datums, budget en urenbudget");

// 2. Standaardtaken per fase uit de template
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("list", { name: "Taken Intake" }).getByText("Intakegesprek").waitFor();
await page.getByRole("list", { name: "Taken Livegang" }).getByText("Website live zetten").waitFor();
await page.getByRole("textbox", { name: "Taak toevoegen aan Ontwerp" }).fill("Moodboard maken");
await page.getByRole("textbox", { name: "Taak toevoegen aan Ontwerp" }).press("Enter");
await page.getByRole("list", { name: "Taken Ontwerp" }).getByText("Moodboard maken").waitFor();
ok("standaardtaken per fase aangemaakt; taak toevoegen aan een fase");

// 3. Team over vakgebieden heen (melding voor nieuw teamlid)
await page.getByRole("tab", { name: "Overzicht" }).click();
await page.getByRole("button", { name: "Toevoegen" }).first().click();
dlg = page.getByRole("dialog", { name: "Teamlid toevoegen" });
await dlg.getByLabel("Medewerker").selectOption({ label: "Klant Tester" });
await dlg.getByText("Fotografie", { exact: true }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Team bijgewerkt: Klant Tester.");
await page.getByRole("button", { name: "Toevoegen" }).first().click();
dlg = page.getByRole("dialog", { name: "Teamlid toevoegen" });
await dlg.getByLabel("Medewerker").selectOption({ label: "Dean Vermaas" });
await dlg.getByText("Advertising", { exact: true }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Team bijgewerkt: Dean Vermaas.");
const team = page.getByRole("list", { name: "Projectteam" });
await team.getByText("Projectleider").waitFor();
await team.getByText("Fotografie").waitFor();
await team.getByText("Advertising").waitFor();
ok("projectteam met vakgebieden (web, content, social in één project)");

// 4. Fase afronden → volgende fase actief; mijlpaal
await page.getByRole("button", { name: "Fase Intake afronden" }).click();
await toast(page, "Fase afgerond.");
await phases.getByRole("listitem").filter({ hasText: "Ontwerp" }).getByText("Huidige fase").waitFor();
await page.getByRole("button", { name: "Mijlpaal" }).click();
dlg = page.getByRole("dialog", { name: "Mijlpaal toevoegen" });
await dlg.getByLabel("Mijlpaal").fill("Ontwerp akkoord");
await dlg.getByLabel("Datum").fill(amsterdam(10));
await dlg.getByLabel("Fase").selectOption({ label: "Ontwerp" });
await dlg.getByRole("button", { name: "Opslaan" }).click();
await page.getByRole("list", { name: "Mijlpalen" }).getByText("Ontwerp akkoord").waitFor();
await page.getByRole("checkbox", { name: "Ontwerp akkoord behaald" }).click();
await toast(page, "Mijlpaal bijgewerkt.");
await page.getByRole("checkbox", { name: "Ontwerp akkoord heropenen" }).waitFor();
ok("fase afronden zet de volgende fase actief; mijlpaal toevoegen en behalen");

// 5. Voortgang: taak afronden
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("checkbox", { name: "Intakegesprek afronden" }).click();
await toast(page, "Status: Afgerond.");
await page.getByRole("tab", { name: "Overzicht" }).click();
await page.getByText(/1 van 10 taken af/).waitFor();
await page.getByText("10%").first().waitFor();
ok("voortgang volgt afgeronde taken");

// 6. Afhankelijkheid: livegang wacht op de checklist
await page.getByRole("tab", { name: /Taken/ }).click();
const checklistHref = await page.getByRole("link", { name: "Livegangschecklist" }).getAttribute("href");
await page.goto(BASE + checklistHref);
const checklistNr = (await page.locator("main").getByText(/^T-\d{4}$/).first().innerText()).trim();
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("link", { name: "Website live zetten" }).click();
await page.getByRole("heading", { name: "Website live zetten", level: 1 }).waitFor();
await page.getByLabel("Wacht op taak").fill(checklistNr);
await page.getByRole("button", { name: "Toevoegen" }).last().click();
await toast(page, `Wacht nu op ${checklistNr}.`);
await page.getByRole("list", { name: "Wacht op" }).getByText("Livegangschecklist").waitFor();
await page.getByLabel("Status").first().selectOption({ label: "Afgerond" });
await toast(page, "Deze taak wacht nog op");
// Kring weigeren: de checklist laten wachten op de livegang
const liveNr = (await page.locator("main").getByText(/^T-\d{4}$/).first().innerText()).trim();
await page.goto(BASE + checklistHref);
await page.getByLabel("Wacht op taak").fill(liveNr);
await page.getByRole("button", { name: "Toevoegen" }).last().click();
await page.getByText("Dat zou een kring maken").waitFor();
await shot(page, "f6-02-afhankelijkheid");
ok("afhankelijkheid: afronden geblokkeerd zolang de andere taak open is; kringen geweigerd");

// 6b. Eén overzicht van afhankelijkheden: wie wacht op wie (ook met subtaken)
// Wireframes krijgt Dean als verantwoordelijke; "Thema en pagina's bouwen" (beheerder) gaat erop wachten.
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("link", { name: "Wireframes" }).click();
await page.getByRole("heading", { name: "Wireframes", level: 1 }).waitFor();
const wireframesUrl = page.url();
await page.getByRole("button", { name: "Bewerken", exact: true }).click();
dlg = page.getByRole("dialog", { name: "Taak bewerken" });
await dlg.getByLabel("Verantwoordelijke").selectOption({ label: "Dean Vermaas" });
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "Taak opgeslagen.");
// Subtaak onder "Visueel ontwerp homepage"
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("link", { name: "Visueel ontwerp homepage" }).click();
await page.getByLabel("Nieuwe subtaak").fill("Foto's aanleveren");
await page.getByLabel("Nieuwe subtaak").press("Enter");
await page.getByRole("list", { name: "Subtaken" }).getByText("Foto's aanleveren").waitFor();
await page.getByRole("list", { name: "Wacht op" }).getByText("Foto's aanleveren (subtaak)").waitFor();
// Afhankelijkheid toevoegen vanuit het overzicht zelf
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Afhankelijkheden/ }).click();
const pick = async (sel, re) => {
  const value = await sel.locator("option").evaluateAll((opts, src) => opts.find((o) => new RegExp(src).test(o.textContent))?.value, re.source);
  assert.ok(value, `optie ${re} niet gevonden`);
  await sel.selectOption(value);
};
await pick(page.getByLabel("Taak die wacht"), /Thema en pagina's bouwen/);
await pick(page.getByLabel("Wacht op taak"), /Wireframes.*Dean Vermaas/);
await page.getByRole("button", { name: "Toevoegen" }).last().click();
await toast(page, "Wacht nu op");
const who = page.getByRole("list", { name: "Per persoon" });
await who.getByText("Dean Vermaas").first().waitFor();
await who.getByText("subtaak:", { exact: true }).first().waitFor();
await who.getByText("eigen taken").waitFor();
const first = page.getByRole("list", { name: "Eerst oppakken" });
await first.getByText("Wireframes").waitFor();
await first.getByText("Foto's aanleveren").waitFor();
await first.getByText("Livegangschecklist").waitFor();
const rowsTable = page.getByRole("table", { name: "Alle wachtrelaties" });
assert.ok(await rowsTable.getByRole("row").count() >= 4, "header + minstens 3 wachtrelaties");
await shot(page, "f6-04-wie-wacht-op-wie");
// Subtaak afronden lost de wachtrelatie op
await page.goto(wireframesUrl);
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("link", { name: "Visueel ontwerp homepage" }).click();
await page.getByRole("checkbox", { name: "Foto's aanleveren afronden" }).click();
await toast(page, "Status: Afgerond.");
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Afhankelijkheden/ }).click();
assert.equal(await page.getByRole("list", { name: "Eerst oppakken" }).getByText("Foto's aanleveren").count(), 0, "opgelost na afronden subtaak");
await page.getByRole("button", { name: /Toon \d+ opgeloste/ }).click();
await rowsTable.getByText("Opgelost").first().waitFor();
ok("tabblad Afhankelijkheden, één overzicht wie wacht op wie: per persoon, eerst oppakken, alle relaties incl. subtaken; toevoegen vanuit het overzicht");

// 7. Oplevering met revisie en akkoord
await page.goto(projectUrl);
await page.getByRole("tab", { name: /Opleveringen/ }).click();
await page.getByRole("button", { name: "Oplevering" }).click();
dlg = page.getByRole("dialog", { name: "Oplevering toevoegen" });
await dlg.getByLabel("Oplevering").fill("Ontwerp homepage");
await dlg.getByLabel("Link (optioneel)").fill("staging.studio-oost.nl");
await dlg.getByLabel("Fase").selectOption({ label: "Ontwerp" });
await dlg.getByRole("button", { name: "Opslaan" }).click();
const del = page.getByRole("list", { name: "Opleveringen" }).getByRole("listitem").filter({ hasText: "Ontwerp homepage" });
await del.getByText("Nog te doen").waitFor();
for (const [btn, label] of [["Klaar voor oplevering", "Klaar voor oplevering"], ["Opgeleverd", "Opgeleverd"]]) {
  await del.getByRole("button", { name: btn }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Bevestigen" }).click();
  await del.getByText(label, { exact: true }).first().waitFor();
}
await del.getByRole("button", { name: "Revisie gevraagd" }).click();
dlg = page.getByRole("dialog");
await dlg.getByRole("button", { name: "Bevestigen" }).click();
await dlg.getByText("Beschrijf wat er aangepast moet worden").waitFor();
await dlg.getByLabel("Feedback van de klant").fill("Logo groter en andere foto bovenaan.");
await dlg.getByRole("button", { name: "Bevestigen" }).click();
await del.getByText("1 revisie").waitFor();
await del.getByText("Logo groter en andere foto bovenaan.").waitFor();
await del.getByRole("button", { name: "Opgeleverd" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Bevestigen" }).click();
await del.getByRole("button", { name: "Akkoord klant" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Bevestigen" }).click();
await del.getByText("Akkoord klant", { exact: true }).first().waitFor();
await page.getByRole("tab", { name: "Logboek" }).click();
await page.getByText("Oplevering Ontwerp homepage: Revisie gevraagd (revisie 1): Logo groter en andere foto bovenaan.").waitFor();
await shot(page, "f6-03-opleveringen");
ok("oplevering: klaar → opgeleverd → revisie (feedback verplicht, geteld) → akkoord, in het logboek");

// 8. Tweede (intern) project zonder de medewerker; templatebeheer
await page.goto(BASE + "/projecten/templates");
await page.getByRole("button", { name: "Nieuwe template" }).click();
dlg = page.getByRole("dialog", { name: "Nieuwe template" });
await dlg.getByLabel("Naam").fill("Social campagne");
await dlg.getByLabel("Projecttype").fill("Social");
await dlg.getByLabel("Fases en standaardtaken").fill("Concept\n- Contentplan\nProductie\n- Posts maken\n- Visuals maken\nLive");
await dlg.getByRole("button", { name: "Opslaan" }).click();
await page.getByRole("list", { name: "Templates" }).getByText("Social campagne").waitFor();
await page.goto(BASE + "/projecten");
await page.getByRole("button", { name: "Nieuw project" }).click();
dlg = page.getByRole("dialog", { name: "Nieuw project" });
await dlg.getByLabel("Template").selectOption({ label: "Social campagne" });
await dlg.getByText("Fases: Concept → Productie → Live").waitFor();
await dlg.getByLabel("Projectnaam").fill("Interne campagne De Leo Media");
await dlg.getByRole("button", { name: "Project aanmaken" }).click();
await page.getByRole("heading", { name: "Interne campagne De Leo Media", level: 1 }).waitFor();
const internalUrl = page.url();
ok("eigen template met fases en standaardtaken; bruikbaar voor een nieuw project");

// 9. Medewerker: ziet het eigen project en de taken, geen budget, geen beheer, geen ander project
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
await emp.getByRole("button", { name: /Meldingen \(\d+ ongelezen\)/ }).click();
await emp.getByText("Je bent toegevoegd aan project Website Studio Oost").waitFor();
await emp.keyboard.press("Escape");
await emp.goto(BASE + "/projecten?weergave=mijn");
await emp.getByRole("list", { name: "Projecten" }).getByRole("link", { name: /Website Studio Oost/ }).click();
await emp.getByRole("heading", { name: "Website Studio Oost", level: 1 }).waitFor();
assert.equal(await emp.getByText("Projectbudget").count(), 0, "budget verborgen voor medewerker");
assert.equal(await emp.getByRole("button", { name: "Bewerken" }).count(), 0, "medewerker bewerkt geen project");
assert.equal(await emp.getByRole("button", { name: /Fase .* afronden/ }).count(), 0, "medewerker rondt geen fase af");
await emp.getByRole("tab", { name: /Taken/ }).click();
await emp.getByRole("list", { name: "Taken Ontwerp" }).getByText("Moodboard maken").waitFor();
assert.equal((await emp.goto(internalUrl)).status(), 404, "ander project niet zichtbaar");
const s = await (await emp.request.get(BASE + "/api/zoeken?q=Interne campagne")).json();
assert.equal(s.results.filter((r) => r.kind === "project").length, 0, "zoeken lekt geen projecten");
await empCtx.close();
ok("medewerker: melding, ziet eigen project en projecttaken; geen budget, geen beheer, geen ander project");

// 10. Klantkaart en Ctrl+K
await page.goto(BASE + "/klanten?q=Studio");
await page.getByRole("link", { name: /Studio Oost/ }).click();
await page.getByRole("tab", { name: /Projecten/ }).click();
await page.getByRole("list", { name: "Projecten bij deze klant" }).getByText("Website Studio Oost").waitFor();
await page.keyboard.press("Control+k");
await page.getByRole("textbox", { name: "Zoeken" }).fill("Website Studio");
await page.getByRole("option", { name: /Website Studio Oost.*Project/ }).waitFor();
await page.keyboard.press("Escape");
ok("tabblad Projecten op de klantkaart; Ctrl+K vindt projecten");

// 11. Verwijderen → prullenbak → herstellen
await page.goto(internalUrl);
await page.getByRole("button", { name: "Project verwijderen" }).click();
await page.getByRole("button", { name: "Naar prullenbak" }).click();
await page.waitForURL(/\/projecten$/);
await page.goto(BASE + "/prullenbak");
await page.getByRole("row", { name: /Interne campagne De Leo Media/ }).getByRole("button", { name: "Herstellen" }).click();
await toast(page, "“Interne campagne De Leo Media” is hersteld.");
ok("project naar prullenbak en hersteld");

// 12. Overzicht en mobiel
await page.goto(BASE + "/projecten");
await page.getByRole("list", { name: "Projecten" }).getByText("Website Studio Oost").waitFor();
await shot(page, "f6-01-projecten");
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/projecten", projectUrl.replace(/^https?:\/\/[^/]+/, ""), "/projecten/templates"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await mob.close();
ok("projectenoverzicht en mobiel zonder horizontale scroll");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-6-tests geslaagd.");
