// End-to-end test fase 3 (medewerkers, profielen, organisatie, dashboard, voorkeuren).
// Draai NA tests/e2e/auth.mjs (gebruikt de ingelogde super admin):
//   BASE_URL=… STATE=/pad/state.json PHOTO=/pad/foto.png SHOTS=map node tests/e2e/team.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STATE = process.env.STATE;
const SHOTS = process.env.SHOTS;
const ok = (m) => console.log("✓", m);
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

// 1. Huidige medewerkers voorbereiden
await page.goto(BASE + "/team");
await page.getByRole("button", { name: /Huidige medewerkers voorbereiden \(9\)/ }).click();
await page.getByText(/9 medewerkers voorbereid/).waitFor();
await page.getByRole("link", { name: /Serena de Leo/ }).waitFor();
assert.equal(await page.getByRole("button", { name: /Huidige medewerkers voorbereiden/ }).count(), 0, "knop verdwijnt als iedereen bestaat");
await shot(page, "f3-01-team");
ok("negen huidige medewerkers voorbereid als profiel (zonder account)");

// 2. Filter op afdeling
await page.getByRole("button", { name: /Marketing & content/ }).click();
const cards = page.getByRole("list", { name: "Collega's" }).getByRole("listitem");
assert.equal(await cards.count(), 4, "Rianne, Remke, Julia en Isa");
ok("filteren op afdeling");

// 3. Profiel van Remke: afdeling, voorbereid, geen leidinggevende (gelijkwaardige cultuur), nog niet uit te nodigen
await page.getByRole("link", { name: /Remke Huisman/ }).click();
await page.getByRole("heading", { name: "Remke Huisman", level: 1 }).waitFor();
await page.getByText("Marketing & content").first().waitFor();
assert.equal(await page.getByText("Leidinggevende").count(), 0, "geen leidinggevenden");
await page.getByText("Voorbereid", { exact: true }).first().waitFor();
assert.ok(await page.getByRole("button", { name: "Uitnodigen" }).isDisabled(), "zonder e-mail niet uit te nodigen");
ok("profiel toont afdeling en status, zonder leidinggevende; uitnodigen vereist e-mail");

// 4. Bewerken met validatie, daarna uitnodigen
await page.getByRole("button", { name: "Bewerken" }).click();
const panel = page.getByRole("dialog", { name: /Remke Huisman bewerken/ });
await panel.getByLabel("Contracturen per week").fill("abc");
await panel.getByRole("button", { name: "Opslaan" }).click();
await panel.getByText("Vul een aantal uren tussen 0 en 60 in").waitFor();
await panel.getByLabel("Contracturen per week").fill("32");
await panel.getByLabel("Zakelijk e-mailadres").fill("remke@voorbeeld.test");
await panel.getByLabel("Telefoonnummer").fill("06 12345678");
await panel.getByTitle("vrijdag").click();
assert.equal(await panel.getByLabel("vrijdag").isChecked(), false);
await panel.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Profiel opgeslagen.").waitFor();
await page.reload();
await page.getByText("32 uur per week").waitFor();
await page.getByText("06 12345678").first().waitFor();
await page.getByRole("button", { name: "Uitnodigen" }).click();
assert.match(await page.getByTestId("access-link").inputValue(), /\/uitnodiging\//);
await page.getByRole("button", { name: "Klaar" }).click();
await page.getByText("Uitgenodigd").first().waitFor();
await shot(page, "f3-02-profiel");
ok("profiel bewerken (validatie, uren, werkdagen, contact) en uitnodigen");

// 5. Profielfoto uploaden via Mijn account
await page.goto(BASE + "/account");
await page.getByLabel("Profielfoto kiezen").setInputFiles(process.env.PHOTO);
await page.getByText("Profielfoto opgeslagen.").waitFor();
await page.waitForFunction(() => !!document.querySelector('button[aria-label="Gebruikersmenu"] img'));
const imgSrc = await page.locator('button[aria-label="Gebruikersmenu"] img').getAttribute("src");
const res = await page.request.get(BASE + imgSrc);
assert.equal(res.headers()["content-type"], "image/webp");
const anon = await fetch(BASE + imgSrc, { redirect: "manual" });
assert.ok([307, 401].includes(anon.status), "foto niet zichtbaar zonder inloggen");
ok("profielfoto: verkleind naar WebP, opgeslagen, alleen voor ingelogde gebruikers");

// 6. Organisatie: vakgebied met dienstkleur toevoegen en verwijderen
await page.goto(BASE + "/organisatie");
await page.getByRole("button", { name: "Vakgebied", exact: true }).click();
const vd = page.getByRole("dialog", { name: "Nieuw vakgebied" });
await vd.getByLabel("Naam").fill("Testvakgebied");
await vd.getByLabel("Dienst (bepaalt de kleur)").selectOption({ label: "Web, AI & performance" });
await vd.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Vakgebied toegevoegd.").waitFor();
await page.getByRole("button", { name: "Testvakgebied verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.getByText("Vakgebied verwijderd.").waitFor();
await page.getByRole("button", { name: "Grafische vormgeving verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.getByText(/nog aan 1 medewerker/).waitFor();
await shot(page, "f3-03-organisatie");
ok("vakgebieden beheren; gekoppeld vakgebied niet te verwijderen");

// 7. Dashboard aanpassen (wordt per gebruiker opgeslagen)
await page.goto(BASE + "/");
await page.getByRole("region", { name: "Teamoverzicht" }).waitFor();
await page.getByRole("button", { name: "Dashboard aanpassen" }).click();
await page.getByRole("button", { name: "Teamoverzicht verbergen" }).click();
await page.getByRole("button", { name: "Persoonlijke notities omhoog" }).click();
await page.getByRole("button", { name: "Klaar" }).click();
assert.equal(await page.getByRole("region", { name: "Teamoverzicht" }).count(), 0);
await page.getByRole("textbox", { name: "Persoonlijke notities" }).fill("Remke inwerken op maandag");
await page.getByText("Opgeslagen", { exact: true }).waitFor();
await page.waitForTimeout(300);
const fresh = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const p2 = await fresh.newPage();
await p2.goto(BASE + "/");
assert.equal(await p2.getByRole("region", { name: "Teamoverzicht" }).count(), 0, "indeling uit de database, niet uit de browser");
assert.equal(await p2.getByRole("textbox", { name: "Persoonlijke notities" }).inputValue(), "Remke inwerken op maandag");
await shot(p2, "f3-04-dashboard");
await fresh.close();
ok("dashboard: widget verbergen en verplaatsen; notities en indeling bewaard in de database");

// 8. Thema volgt de gebruiker naar een nieuw apparaat (zonder cookie)
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Donker" }).click();
await page.getByRole("radio", { name: "Dusk" }).click();
await page.keyboard.press("Escape");
await page.waitForTimeout(700);
const dev = await browser.newContext({ storageState: STATE });
await dev.clearCookies({ name: "dlm-theme" }); await dev.clearCookies({ name: "dlm-scheme" });
const p3 = await dev.newPage();
await p3.goto(BASE + "/team");
await p3.waitForFunction(() => document.documentElement.classList.contains("dark") && document.documentElement.dataset.scheme === "dusk");
await dev.close();
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("radio", { name: "Systeem" }).click();
await page.getByRole("radio", { name: "Prussian" }).click();
await page.keyboard.press("Escape");
ok("thema en kleurindeling komen terug op een nieuw apparaat");

// 9. Mobiel: team en profiel zonder horizontale scroll
const m = await browser.newContext({ ...devices["iPhone 13"], storageState: STATE });
const mp = await m.newPage();
for (const path of ["/team", "/account", "/organisatie"]) {
  await mp.goto(BASE + path);
  assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `${path} mobiel`);
}
await shot(mp, "f3-05-mobiel");
await m.close();
ok("mobiel zonder horizontale scroll (team, account, organisatie)");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-3-tests geslaagd.");
