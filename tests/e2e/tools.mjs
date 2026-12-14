// End-to-end test fase 8 (tools-omgeving, favorieten, toolbeheer, interne tools, transfertool).
// Draai NA auth → team (gebruikt de super admin en medewerker "Klant Tester"); lokale opslag (.storage/):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/tools.mjs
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

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE, permissions: ["clipboard-read", "clipboard-write"] });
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

// 1. Toolsoverzicht: interne tools, categorieën, zoeken
await page.goto(BASE + "/tools");
await page.getByRole("heading", { name: "Tools", exact: true }).waitFor();
const all = page.getByRole("list", { name: "Tools" });
for (const n of ["Transfertool", "UTM-generator", "SEO-preview", "Wachtwoordgenerator"]) await all.getByText(n, { exact: true }).waitFor();
await page.getByLabel("Tools zoeken").fill("utm");
await all.getByText("UTM-generator", { exact: true }).waitFor();
assert.equal(await all.getByText("Transfertool", { exact: true }).count(), 0, "zoeken filtert");
await page.getByLabel("Tools zoeken").fill("");
ok("toolsoverzicht toont interne tools; zoeken werkt");

// 2. Favorieten: bovenaan het overzicht en in het menu
await page.getByRole("button", { name: "UTM-generator aan favorieten toevoegen" }).click();
await toast(page, "Toegevoegd aan je favorieten.");
await page.getByRole("list", { name: "Favoriete tools" }).getByText("UTM-generator").waitFor();
await page.reload();
await page.getByRole("list", { name: "Favoriete tools" }).getByText("UTM-generator").waitFor();
await shot(page, "f8-tools");
ok("favoriet maken; blijft bewaard na herladen");

// 3. Interne tools werken
await page.getByRole("list", { name: "Favoriete tools" }).getByRole("link", { name: /UTM-generator/ }).click();
await page.getByLabel("Website-adres").fill("https://klant.nl/actie");
await page.getByLabel("Bron (utm_source)").fill("Facebook");
await page.getByLabel("Medium (utm_medium)").fill("paid_social");
await page.getByLabel("Campagne (utm_campaign)").fill("Kerst actie");
await page.getByText("https://klant.nl/actie?utm_source=facebook&utm_medium=paid_social&utm_campaign=kerst_actie").first().waitFor();
await page.goto(BASE + "/tools/wachtwoord");
await page.getByRole("heading", { name: "Wachtwoordgenerator" }).waitFor();
ok("interne tools (UTM-generator, wachtwoordgenerator) werken");

// 4. Toolbeheer: externe tool alleen zichtbaar voor de rol Admin
await page.goto(BASE + "/instellingen#tools");
const tc = page.locator("#tools");
await tc.getByRole("button", { name: "Tool toevoegen" }).click();
await tc.getByLabel("Naam").fill("Interne boekhouding");
await tc.getByLabel("Link").fill("http://boekhouding.voorbeeld.test");
await tc.getByLabel("Categorie").fill("Financieel");
await tc.getByRole("checkbox", { name: "Admin", exact: true }).check();
await tc.getByRole("checkbox", { name: "Super admin", exact: true }).check();
await tc.getByRole("button", { name: "Tool toevoegen" }).last().click();
await tc.getByText("Vul een volledige, beveiligde link in (https://…)").first().waitFor();
await tc.getByLabel("Link").fill("https://boekhouding.voorbeeld.test");
await tc.getByRole("button", { name: "Tool toevoegen" }).last().click();
await toast(page, "Tool toegevoegd.");
await page.goto(BASE + "/tools");
await page.getByRole("list", { name: "Tools" }).getByText("Interne boekhouding").waitFor();
await emp.goto(BASE + "/tools");
await emp.getByRole("list", { name: "Tools" }).getByText("Transfertool", { exact: true }).waitFor();
assert.equal(await emp.getByRole("list", { name: "Tools" }).getByText("Interne boekhouding").count(), 0, "medewerker ziet beperkte tool niet");
ok("toolbeheer: https verplicht, beperking per rol werkt server-side");

// 5. Transfertool: uploaden met wachtwoord, link maken
await page.goto(BASE + "/tools/transfer");
await page.getByRole("heading", { name: "Transfertool" }).waitFor();
await page.getByRole("button", { name: "Uploaden en link maken" }).click();
await page.getByText("Kies minstens één bestand").waitFor();
await page.locator("input[type=file]").setInputFiles([
  { name: "ontwerp-december.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 testbestand ".repeat(5000)) },
  { name: "logo final (2).png", mimeType: "image/png", buffer: Buffer.alloc(150_000, 7) },
]);
await page.getByRole("list", { name: "Gekozen bestanden" }).getByText("ontwerp-december.pdf").waitFor();
await page.getByLabel("Titel").fill("Ontwerpen december");
await page.getByLabel("Ontvangers (e-mail)").fill("geen-email");
await page.getByLabel("Persoonlijk bericht").fill("Hierbij de ontwerpen. Groet!");
await page.getByLabel("Wachtwoord").fill("geheim123");
await page.getByRole("button", { name: "Uploaden en link maken" }).click();
await page.getByText("Een van de e-mailadressen is ongeldig").first().waitFor();
await page.getByLabel("Ontvangers (e-mail)").fill("");
await page.getByLabel("Geldig (dagen)").fill("3");
await page.getByRole("button", { name: "Uploaden en link maken" }).click();
await toast(page, "Transfer klaar");
const link = await page.getByLabel("Nieuwe downloadlink").inputValue();
assert.match(link, /\/t\/[A-Za-z0-9_-]{30,}$/);
const panel = page.getByRole("dialog");
await panel.getByText("Nog niet gedownload.").waitFor();
await shot(page, "f8-transfer");
await panel.getByRole("button", { name: "Sluiten" }).first().click().catch(() => page.keyboard.press("Escape"));
ok("transfer: validatie, meerdere bestanden uploaden, link met wachtwoord");

// 6. Publieke pagina zonder account: wachtwoord, downloaden, downloadlog
const pub = await browser.newContext({ viewport: { width: 420, height: 860 }, acceptDownloads: true });
const guest = await pub.newPage();
guest.on("pageerror", (e) => errors.push(e.message));
await guest.goto(BASE + new URL(link).pathname);
await guest.getByText("Deze bestanden zijn beveiligd met een wachtwoord.").waitFor();
assert.equal(await guest.getByText("ontwerp-december.pdf").count(), 0, "bestanden verborgen zonder wachtwoord");
const tokenPath = new URL(link).pathname;
const direct = await pub.request.get(BASE + tokenPath + "/d/onbekend", { maxRedirects: 0 });
assert.equal(direct.status(), 303, "download zonder wachtwoord stuurt terug");
await guest.getByLabel("Wachtwoord").fill("fout-wachtwoord");
await guest.getByRole("button", { name: "Bestanden tonen" }).click();
await guest.getByText("Onjuist wachtwoord.").waitFor();
await guest.getByLabel("Wachtwoord").fill("geheim123");
await guest.getByRole("button", { name: "Bestanden tonen" }).click();
await guest.getByText("Hierbij de ontwerpen. Groet!").waitFor();
await shot(guest, "f8-download");
const [dl] = await Promise.all([guest.waitForEvent("download"), guest.getByRole("link", { name: "logo final (2).png downloaden" }).click()]);
assert.equal(dl.suggestedFilename(), "logo final (2).png");
const fs = await import("node:fs/promises");
assert.equal((await fs.stat(await dl.path())).size, 150_000, "volledig bestand gedownload");
ok("publieke pagina: wachtwoord vereist, download levert het juiste bestand");

await page.reload();
await page.getByRole("button", { name: /Ontwerpen december/ }).click();
await page.getByRole("list", { name: "Downloadlog" }).getByText("logo final (2).png").waitFor();
await page.goto(BASE + "/meldingen");
await page.getByText("Je transfer is gedownload: Ontwerpen december").first().waitFor();
ok("download vastgelegd in de historie; afzender krijgt een melding");

// 7. Medewerker ziet alleen eigen transfers
await emp.goto(BASE + "/tools/transfer");
await emp.getByText("Nog geen transfers").waitFor();
ok("medewerker ziet transfers van een ander niet");

// 8. Intrekken: link werkt niet meer, bestanden verwijderd
await page.goto(BASE + "/tools/transfer");
await page.getByRole("button", { name: /Ontwerpen december/ }).click();
await page.getByRole("button", { name: "Intrekken" }).click();
await page.getByRole("dialog", { name: "Transfer intrekken?" }).getByRole("button", { name: "Intrekken" }).click();
await toast(page, "Transfer ingetrokken.");
await guest.goto(BASE + new URL(link).pathname);
await guest.getByRole("heading", { name: "Deze link is ingetrokken" }).waitFor();
const after = await pub.request.get(BASE + tokenPath + "/d/x", { maxRedirects: 0 });
assert.equal(after.status(), 303);
ok("intrekken: link toont nette melding, downloaden kan niet meer");

// 8b. Ingetrokken transfer verwijderen → prullenbak → herstellen
await page.goto(BASE + "/tools/transfer");
const list = page.getByRole("list", { name: "Transfers" });
await list.getByRole("button", { name: /Ontwerpen december/ }).first().waitFor();
await list.getByRole("button", { name: /Ontwerpen december.* verwijderen$/ }).click();
await page.getByRole("dialog", { name: "Transfer verwijderen?" }).getByRole("button", { name: "Verwijderen" }).click();
await toast(page, "Transfer verwijderd.");
await list.getByRole("button", { name: /Ontwerpen december/ }).first().waitFor({ state: "detached" });
assert.equal(await list.getByRole("button", { name: /Ontwerpen december/ }).count(), 0);
await page.goto(BASE + "/prullenbak");
const trashRow = page.getByRole("row", { name: /Ontwerpen december/ });
await trashRow.getByText("Transfer").waitFor();
await trashRow.getByRole("button", { name: "Herstellen" }).click();
await toast(page, "is hersteld");
await page.goto(BASE + "/tools/transfer");
await page.getByRole("list", { name: "Transfers" }).getByRole("button", { name: /Ontwerpen december/ }).first().waitFor();
ok("ingetrokken transfer verwijderen naar de prullenbak en herstellen");

// 9. Onbekende link en transferdomein-startpagina
await guest.goto(BASE + "/t/bestaat-niet-bestaat-niet-123456");
await guest.getByRole("heading", { name: "Link niet gevonden" }).waitFor();
ok("onbekende link geeft een vriendelijke melding");

// 10. Cron zonder geheim weigert
const cron = await pub.request.get(BASE + "/api/cron/transfers");
assert.equal(cron.status(), 401);
ok("opruimtaak alleen met geheim");

// 11. Veel bestanden (geen maximum aantal) en SVG
await page.goto(BASE + "/tools/transfer");
await page.getByRole("heading", { name: "Transfertool" }).waitFor();
const many = Array.from({ length: 60 }, (_, i) => ({ name: `foto-${String(i + 1).padStart(2, "0")}.jpg`, mimeType: "image/jpeg", buffer: Buffer.alloc(1000 + i, i) }));
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#8a1538"/></svg>'.repeat(40);
await page.locator("input[type=file]").setInputFiles([{ name: "logo-transparant.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) }, ...many]);
await page.getByRole("list", { name: "Gekozen bestanden" }).getByText("logo-transparant.svg").waitFor();
await page.getByLabel("Titel").fill("Veel bestanden");
await page.getByRole("button", { name: "Uploaden en link maken" }).click();
await toast(page, "Transfer klaar");
const manyLink = await page.getByLabel("Nieuwe downloadlink").inputValue();
await guest.goto(BASE + new URL(manyLink).pathname);
await guest.getByText("foto-60.jpg").waitFor();
const [svgDl] = await Promise.all([guest.waitForEvent("download"), guest.getByRole("link", { name: "logo-transparant.svg downloaden" }).click()]);
assert.equal((await fs.stat(await svgDl.path())).size, Buffer.byteLength(svg), "SVG volledig gedownload");
ok("61 bestanden in één transfer, waaronder een SVG");

await pub.close();
assert.deepEqual(errors, [], "geen JavaScript-fouten");
ok("geen JavaScript-fouten");
await browser.close();
