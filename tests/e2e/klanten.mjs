// End-to-end test fase 4 (CRM en klantdossiers).
// Draai NA tests/e2e/auth.mjs en tests/e2e/team.mjs (gebruikt de ingelogde super admin):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/klanten.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STATE = process.env.STATE;
const SHOTS = process.env.SHOTS;
const ok = (m) => console.log("✓", m);
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const tmp = mkdtempSync(join(tmpdir(), "klanten-"));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const toast = (t) => page.getByText(t, { exact: false }).first().waitFor();

// 1. Lege toestand en nieuwe klant aanmaken (met validatie)
await page.goto(BASE + "/klanten");
await page.getByText("Nog geen klanten").waitFor();
await page.getByRole("button", { name: "Nieuwe klant" }).first().click();
let dlg = page.getByRole("dialog", { name: "Nieuwe klant" });
await dlg.getByLabel("Bedrijfsnaam").fill("Bakkerij Noord");
await dlg.getByLabel("KvK-nummer").fill("1234");
await dlg.getByRole("button", { name: "Klant aanmaken" }).click();
await dlg.getByText("Een KvK-nummer heeft 8 cijfers").waitFor();
await dlg.getByLabel("KvK-nummer").fill("12345678");
await dlg.getByLabel("Website").fill("bakkerijnoord.nl");
await dlg.getByLabel("Plaats").fill("Assen");
await dlg.getByLabel("Branche").fill("Horeca");
await dlg.getByLabel("Tags").fill("web, lokaal");
await dlg.getByLabel("Accountmanager").selectOption({ label: "Remke Huisman" });
await dlg.getByRole("button", { name: "Klant aanmaken" }).click();
await page.getByRole("heading", { name: "Bakkerij Noord", level: 1 }).waitFor();
await page.getByText("K-0001").first().waitFor();
await page.getByRole("link", { name: "bakkerijnoord.nl" }).first().waitFor();
ok("klant aangemaakt met validatie (KvK), website genormaliseerd, klantnummer K-0001");

// 2. Dubbele klant wordt herkend
await page.goto(BASE + "/klanten");
await page.getByRole("button", { name: "Nieuwe klant" }).click();
dlg = page.getByRole("dialog", { name: "Nieuwe klant" });
await dlg.getByLabel("Bedrijfsnaam").fill("bakkerij noord");
await dlg.getByRole("button", { name: "Klant aanmaken" }).click();
await dlg.getByText(/Bestaat al: Bakkerij Noord \(K-0001\)/).waitFor();
await dlg.getByLabel("Toch aanmaken").waitFor();
await dlg.getByRole("button", { name: "Annuleren" }).click();
ok("dubbele klant (zelfde naam) wordt geweigerd, met bewuste uitzondering");

// 3. Contactpersoon toevoegen (primair)
await page.getByRole("link", { name: /Bakkerij Noord/ }).click();
await page.getByRole("heading", { name: "Bakkerij Noord", level: 1 }).waitFor();
await page.getByRole("tab", { name: /Contactpersonen/ }).click();
await page.getByRole("button", { name: "Contactpersoon toevoegen" }).click();
dlg = page.getByRole("dialog", { name: "Contactpersoon toevoegen" });
await dlg.getByLabel("Voornaam").fill("Jan");
await dlg.getByLabel("Achternaam").fill("de Vries");
await dlg.getByLabel("Functie").fill("Eigenaar");
await dlg.getByLabel("E-mailadres").fill("jan@bakkerijnoord.nl");
await dlg.getByLabel("Beslissingsbevoegdheid").selectOption({ label: "Beslist" });
assert.ok(await dlg.getByLabel("Primaire contactpersoon").isChecked(), "eerste contactpersoon is standaard primair");
await dlg.getByLabel("Mag werk goedkeuren").check();
await dlg.getByRole("button", { name: "Toevoegen" }).click();
const contacts = page.getByRole("list", { name: "Contactpersonen" });
await contacts.getByText("Jan de Vries").waitFor();
await contacts.getByText("Primair").waitFor();
await contacts.getByText("Mag goedkeuren").waitFor();
ok("contactpersoon met rol (primair, mag goedkeuren) en beslissingsbevoegdheid");

// 4. Contactmoment vastleggen → klantlogboek en signaal
await page.getByRole("tab", { name: /Communicatie/ }).click();
await page.getByRole("radio", { name: "Telefoongesprek" }).click();
await page.getByLabel("Wat is er besproken?").fill("Evaluatie website, wil graag meer bezoekers uit Assen.");
await page.getByLabel("Met").selectOption({ label: "Jan de Vries" });
await page.getByRole("button", { name: "Opslaan" }).click();
await page.getByRole("list", { name: "Notities en contactmomenten" }).getByText("Evaluatie website").waitFor();
await page.getByRole("tab", { name: "Overzicht" }).click();
await page.getByText("Laatste contact: vandaag").waitFor();
await page.getByText("Telefoongesprek met Jan de Vries vastgelegd").first().waitFor();
ok("contactmoment vastgelegd; zichtbaar in klantlogboek en als gezondheidssignaal");

// 5. Klantgezondheid: reden verplicht
await page.getByRole("button", { name: "Aanpassen" }).click();
dlg = page.getByRole("dialog", { name: "Klantgezondheid aanpassen" });
await dlg.getByRole("radio", { name: "Aandacht" }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await dlg.getByText("Geef de reden voor deze score (verplicht)").waitFor();
await dlg.getByLabel("Reden").fill("Bezoekers dalen, nieuwe campagne nodig");
await dlg.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Reden: Bezoekers dalen, nieuwe campagne nodig").waitFor();
await shot(page, "f4-01-klantkaart");
ok("klantgezondheid met verplichte, zichtbare reden");

// 6. Bewerken: status wijzigen wordt gelogd
await page.getByRole("button", { name: "Bewerken", exact: true }).click();
dlg = page.getByRole("dialog", { name: "Bakkerij Noord bewerken" });
await dlg.getByLabel("Klantstatus").selectOption({ label: "Gepauzeerd" });
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast("Klantgegevens opgeslagen.");
await page.getByRole("tab", { name: "Historie" }).click();
await page.getByText("Status gewijzigd: Actief → Gepauzeerd").first().waitFor();
await page.getByText("Klant aangemaakt").first().waitFor();
ok("status gewijzigd en vastgelegd in het klantlogboek");

// 6b. Team bij de klant: wie doet wat (vakgebieden in dienstkleur + vrije rol)
await page.getByRole("tab", { name: "Overzicht" }).click();
const team = page.getByRole("list", { name: "Team bij deze klant" });
await team.getByText("Accountmanager").waitFor();
await page.getByRole("button", { name: "Rol van Remke Huisman bewerken" }).click();
dlg = page.getByRole("dialog", { name: "Remke Huisman bij deze klant" });
await dlg.getByText("Social media", { exact: true }).click();
await dlg.getByText("Grafische vormgeving", { exact: true }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast("Team bijgewerkt: Remke Huisman.");
await page.getByRole("button", { name: "Toevoegen" }).first().click();
dlg = page.getByRole("dialog", { name: "Teamlid toevoegen" });
await dlg.getByLabel("Medewerker").selectOption({ label: "Serena de Leo" });
await dlg.getByRole("button", { name: "Opslaan" }).click();
await dlg.getByText("Kies minstens één vakgebied of vul een rol in").waitFor();
await dlg.getByLabel("Rol (optioneel)").fill("Strateeg");
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast("Team bijgewerkt: Serena de Leo.");
await page.getByRole("button", { name: "Toevoegen" }).first().click();
dlg = page.getByRole("dialog", { name: "Teamlid toevoegen" });
await dlg.getByLabel("Medewerker").selectOption({ label: "Dean Vermaas" });
await dlg.getByText("Advertising", { exact: true }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast("Team bijgewerkt: Dean Vermaas.");
for (const t of ["Social media", "Grafische vormgeving", "Strateeg", "Advertising"]) await team.getByText(t, { exact: true }).waitFor();
assert.equal(await team.getByRole("listitem").count(), 3, "Remke, Serena en Dean");
await page.getByRole("tab", { name: "Historie" }).click();
await page.getByText("Dean Vermaas toegevoegd aan het team: Advertising").first().waitFor();
await page.getByRole("tab", { name: "Overzicht" }).click();
await shot(page, "f4-04-team");
ok("team bij de klant: vakgebieden in dienstkleur en vrije rol, vastgelegd in het logboek");

// 7. CSV-import: controleren, dan importeren (dubbel en fout worden overgeslagen)
const csv = "﻿Bedrijfsnaam;Plaats;KvK-nummer;Status;Accountmanager;Contactpersoon;E-mail contactpersoon;Tags\r\n" +
  "Fietsplein Assen;Assen;87654321;Actief;Rianne Schaper;Piet Fiets;piet@fietsplein.nl;seo; ads\r\n" +
  "Studio Oost;Emmen;;Projectklant;;;;\r\n" +
  "Bakkerij Noord;Assen;;;;;;\r\n" +
  "Kapot B.V.;;;Onzin;;;;\r\n";
const csvPath = join(tmp, "klanten.csv");
writeFileSync(csvPath, csv);
await page.goto(BASE + "/klanten");
await page.getByRole("button", { name: "Importeren" }).click();
dlg = page.getByRole("dialog", { name: "Klanten importeren (CSV)" });
await dlg.getByLabel("CSV-bestand").setInputFiles(csvPath);
await dlg.getByText("2 nieuw").waitFor();
await dlg.getByText("1 bestaan al").waitFor();
await dlg.getByText("Onbekende status “Onzin”").waitFor();
assert.equal(await page.getByRole("link", { name: /Fietsplein/ }).count(), 0, "controle slaat nog niets op");
await dlg.getByRole("button", { name: "2 klanten importeren" }).click();
await toast("2 klanten geïmporteerd, 2 overgeslagen.");
await page.getByRole("link", { name: /Fietsplein Assen/ }).waitFor();
await page.getByRole("link", { name: /Studio Oost/ }).waitFor();
ok("CSV-import met controle vooraf; dubbele en foute regels overgeslagen");

// 8. Zoeken en filteren (via de URL, dus deelbaar)
await page.getByRole("searchbox", { name: "Klanten zoeken" }).fill("Piet");
await page.waitForURL(/q=Piet/);
await page.getByText("1 van 3 klanten").waitFor();
await page.getByRole("link", { name: /Fietsplein Assen/ }).waitFor();
assert.equal(await page.getByRole("link", { name: /Studio Oost/ }).count(), 0);
await page.getByRole("button", { name: "Filters wissen" }).click();
await page.getByLabel("Status", { exact: true }).selectOption({ label: "Projectklant" });
await page.waitForURL(/status=PROJECT/);
await page.getByText("1 van 3 klanten").waitFor();
await page.getByRole("link", { name: /Studio Oost/ }).waitFor();
assert.equal(await page.getByRole("link", { name: /Bakkerij Noord/ }).count(), 0);
ok("zoeken op contactpersoon en filteren op status");

// 9. Export volgt de filters en is bruikbaar voor Excel
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exporteren" }).click()]);
const exported = readFileSync(await dl.path(), "utf8");
assert.ok(exported.startsWith("﻿Klantnummer;Bedrijfsnaam"), "BOM + puntkomma");
assert.ok(exported.includes("Studio Oost") && !exported.includes("Fietsplein"), "export volgt het filter");
await page.getByRole("button", { name: "Filters wissen" }).click();
await shot(page, "f4-02-klanten");
ok("CSV-export volgt de actieve filters");

// 10. Universele zoekfunctie vindt klanten en contactpersonen
await page.keyboard.press("Control+k");
await page.getByRole("textbox", { name: "Zoeken" }).fill("jan de");
await page.getByRole("option", { name: /Jan de Vries.*Bakkerij Noord/ }).waitFor();
await page.keyboard.press("Escape");
ok("Ctrl+K vindt contactpersonen (server-side, binnen rechten)");

// 11. Contactpersonenoverzicht
await page.goto(BASE + "/klanten/contactpersonen");
await page.getByRole("cell", { name: /Piet Fiets/ }).waitFor();
await page.getByRole("button", { name: "Mag goedkeuren" }).click();
await page.waitForURL(/rol=goedkeuren/);
await page.getByRole("cell", { name: /Jan de Vries/ }).waitFor();
assert.equal(await page.getByRole("cell", { name: /Piet Fiets/ }).count(), 0);
ok("contactpersonenoverzicht met rolfilter");

// 12. Rechten: medewerker ziet alleen toegewezen klanten
await page.goto(BASE + "/team");
await page.getByRole("button", { name: "Medewerker toevoegen" }).click();
dlg = page.getByRole("dialog", { name: "Medewerker toevoegen" });
await dlg.getByLabel("Voornaam").fill("Klant");
await dlg.getByLabel("Achternaam").fill("Tester");
await dlg.getByLabel("Zakelijk e-mailadres").fill("klanttester@voorbeeld.test");
await dlg.getByLabel("Basisrol").selectOption({ label: "Medewerker" });
await dlg.getByLabel("Direct uitnodigen").check();
await dlg.getByRole("button", { name: "Toevoegen" }).click();
const invite = await page.getByTestId("access-link").inputValue();
await page.getByRole("button", { name: "Klaar" }).click();
// Koppel de medewerker als betrokkene aan Studio Oost
await page.goto(BASE + "/klanten?q=Studio");
await page.getByRole("link", { name: /Studio Oost/ }).click();
await page.getByRole("heading", { name: "Studio Oost", level: 1 }).waitFor();
const studioUrl = page.url();
await page.getByRole("button", { name: "Toevoegen" }).first().click();
dlg = page.getByRole("dialog", { name: "Teamlid toevoegen" });
await dlg.getByLabel("Medewerker").selectOption({ label: "Klant Tester" });
await dlg.getByText("Contentcreatie", { exact: true }).click();
await dlg.getByRole("button", { name: "Opslaan" }).click();
await toast("Team bijgewerkt: Klant Tester.");
await page.goto(BASE + "/klanten?q=Bakkerij");
await page.getByRole("link", { name: /Bakkerij Noord/ }).click();
await page.getByRole("heading", { name: "Bakkerij Noord", level: 1 }).waitFor();
const bakkerUrl = page.url();

const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(invite.replace(/^https?:\/\/[^/]+/, BASE));
await emp.getByLabel("Nieuw wachtwoord").fill("Klanten-in-Drenthe-2026!");
await emp.getByLabel("Herhaal wachtwoord").fill("Klanten-in-Drenthe-2026!");
await emp.getByRole("button", { name: "Account activeren" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
await emp.getByText("Studio Oost").first().waitFor(); // dashboardwidget Mijn klanten
await emp.goto(BASE + "/klanten");
await emp.getByRole("link", { name: /Studio Oost/ }).waitFor();
assert.equal(await emp.getByRole("link", { name: /Bakkerij Noord|Fietsplein/ }).count(), 0, "alleen toegewezen klanten");
assert.equal(await emp.getByRole("button", { name: "Nieuwe klant" }).count(), 0, "medewerker maakt geen klanten aan");
// De auth-test (fase 2) gaf Medewerker het exportrecht; de export blijft beperkt tot het eigen bereik.
const empCsv = await (await emp.request.get(BASE + "/klanten/export")).text();
assert.ok(empCsv.includes("Studio Oost") && !empCsv.includes("Bakkerij Noord") && !empCsv.includes("Fietsplein"), "export alleen binnen bereik");
assert.equal((await emp.goto(bakkerUrl)).status(), 404, "niet-toegewezen klant geeft 404");
const search = await (await emp.request.get(BASE + "/api/zoeken?q=Bakkerij")).json();
assert.equal(search.results.length, 0, "zoeken lekt geen andere klanten");
await emp.goto(studioUrl);
await emp.getByRole("heading", { name: "Studio Oost", level: 1 }).waitFor();
assert.equal(await emp.getByRole("button", { name: "Klant verwijderen" }).count(), 0, "medewerker verwijdert geen klanten");
await empCtx.close();
ok("medewerker ziet alleen toegewezen klanten; 404 op andere; export en zoeken blijven binnen bereik");

// 13. Verwijderen → prullenbak → herstellen
await page.goto(bakkerUrl);
await page.getByRole("button", { name: "Klant verwijderen" }).click();
await page.getByRole("button", { name: "Naar prullenbak" }).click();
await page.waitForURL(/\/klanten$/);
assert.equal(await page.getByRole("link", { name: /Bakkerij Noord/ }).count(), 0);
await page.goto(BASE + "/prullenbak");
await page.getByRole("cell", { name: /Bakkerij Noord Klant/ }).waitFor();
await page.getByRole("row", { name: /Bakkerij Noord/ }).getByRole("button", { name: "Herstellen" }).click();
await toast("“Bakkerij Noord” is hersteld.");
await page.goto(BASE + "/klanten");
await page.getByRole("link", { name: /Bakkerij Noord/ }).waitFor();
ok("klant naar prullenbak en weer hersteld");

// 14. Mobiel: overzicht en klantkaart zonder horizontale scroll
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/klanten", bakkerUrl.replace(/^https?:\/\/[^/]+/, ""), "/klanten/contactpersonen"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await shot(m, "f4-03-mobiel");
await mob.close();
ok("mobiel zonder horizontale scroll (overzicht, klantkaart, contactpersonen)");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-4-tests geslaagd.");
