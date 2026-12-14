// End-to-end test fase 11 (rapportagebouwer: sjabloon, blokken, CSV, Workspace-gegevens, goedkeuren, delen, publieke link, PDF, planning).
// Draai NA auth → team → klanten (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/rapportages.mjs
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
const COMPANY = `E2E Bakkerij Brood ${RUN}`;

// Vorige maand (Europe/Amsterdam)
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const [ty, tm] = today.split("-").map(Number);
const prevStart = new Date(Date.UTC(ty, tm - 2, 1)).toISOString().slice(0, 10);
const prevLabel = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${prevStart}T00:00:00Z`));

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("[browser]", m.text().slice(0, 300)); });
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();
const saved = async () => { await page.getByText("Opslaan…").waitFor({ state: "detached" }).catch(() => {}); await page.getByText("Opgeslagen", { exact: true }).waitFor(); };

// 0. Klant aanmaken
await page.goto(BASE + "/klanten");
await page.getByRole("button", { name: "Nieuwe klant" }).first().click();
const kd = page.getByRole("dialog", { name: "Nieuwe klant" });
await kd.getByLabel("Bedrijfsnaam").fill(COMPANY);
await kd.getByRole("button", { name: "Klant aanmaken" }).click();
await page.waitForURL(/\/klanten\/[^/?]+$/);
const clientId = page.url().split("/").pop();
ok("klant aangemaakt");

// 1. Overzicht en nieuwe rapportage via + Nieuw
await page.goto(BASE + "/rapportages");
await page.getByRole("heading", { name: "Rapportages", level: 1 }).waitFor();
await page.getByRole("button", { name: "Nieuw" }).click();
await page.getByRole("menuitem", { name: /Nieuwe rapportage/ }).click();
await page.waitForURL(/\/rapportages\/nieuw/);
await page.goto(`${BASE}/rapportages/nieuw?klant=${clientId}`);
const nf = page.getByRole("form", { name: "Nieuwe rapportage" });
assert.equal(await nf.getByLabel("Sjabloon").evaluate((s) => s.options[s.selectedIndex].text), "Maandrapportage online marketing");
await nf.getByRole("button", { name: /Vorige maand/ }).click();
assert.equal(await nf.getByLabel("Vanaf").inputValue(), prevStart);
assert.match(await nf.getByLabel("Titel").inputValue(), new RegExp(`${COMPANY} ${prevLabel}`));
await nf.getByRole("button", { name: "Rapportage aanmaken" }).click();
await page.waitForURL(/\/rapportages\/(?!nieuw)[^/?]+$/);
const reportUrl = page.url();
const reportId = reportUrl.split("/").pop();
await page.getByRole("group", { name: /Blok 2: Managementsamenvatting/ }).waitFor();
assert.equal(await page.getByRole("group", { name: /^Blok \d+:/ }).count(), 11, "11 blokken uit het sjabloon");
ok("nieuwe rapportage vanuit sjabloon (vorige maand, titel voorgesteld, 11 blokken)");

// 2. Tekst en kerncijfers invullen, autosave en live voorbeeld
const summary = page.getByRole("group", { name: /Managementsamenvatting/ });
await summary.getByLabel(/Tekst van Managementsamenvatting/).fill("Een sterke maand met meer bezoekers dan ooit.");
await saved();
const preview = page.locator("div.sticky");
await preview.getByText("Een sterke maand met meer bezoekers dan ooit.").waitFor();
const kpis = page.getByRole("group", { name: /Belangrijkste resultaten/ });
await kpis.getByLabel("Bezoekers deze periode").fill("1.250");
await kpis.getByLabel("Bezoekers vorige periode").fill("1000");
await kpis.getByLabel("Conversieratio deze periode").fill("2,5");
await saved();
await preview.getByText("1.250").first().waitFor();
await preview.getByText("+25%").first().waitFor();
assert.ok(await preview.getByText("Geen gegevens").first().isVisible(), "lege waarden tonen 'Geen gegevens', niet 0");
ok("tekst en kerncijfers met automatisch opslaan, verschil t.o.v. vorige periode en lege waarden als 'Geen gegevens'");

// 3. CSV in grafiek en bron
const chart = page.getByRole("group", { name: /Websiteverkeer/ });
await chart.getByLabel("CSV importeren").setInputFiles({ name: "verkeer.csv", mimeType: "text/csv", buffer: Buffer.from("Week;Bezoekers;Sessies\nWeek 1;300;410\nWeek 2;280;390\nWeek 3;350;470\n") });
await chart.getByLabel("Label 3").waitFor();
assert.equal(await chart.getByLabel("Naam reeks 2").inputValue(), "Sessies");
await chart.getByLabel(/Bron van blok/).fill("Google Analytics (handmatig ingevoerd)");
await saved();
await preview.getByText("Google Analytics (handmatig ingevoerd)").first().waitFor();
ok("CSV-import vult de grafiek; bron staat bij het blok");

// 4. Werkzaamheden uit de Workspace ophalen
const work = page.getByRole("group", { name: /Uitgevoerde werkzaamheden/ });
await work.getByRole("button", { name: "Ophalen uit Workspace" }).click();
await toast(page, "Gegevens uit de Workspace opgehaald.");
await work.getByLabel(/Bron van blok/).and(page.locator("[value*='Workspace']")).waitFor();
ok("werkzaamheden opgehaald uit de Workspace met bron");

// 5. Input vragen en status
await page.getByRole("group", { name: /SEO-prestaties/ }).getByLabel(/Input vragen voor blok/).selectOption({ label: "Klant Tester" });
await saved();
await page.getByLabel("Status", { exact: true }).selectOption("IN_REVIEW");
await toast(page, "Status bijgewerkt.");
await page.waitForFunction(() => document.querySelector('select[aria-label="Status"]')?.value === "IN_REVIEW");
await shot(page, "rapportage-bouwer");
ok("input gevraagd aan collega; status naar ter controle");

// 6. Concept-PDF
const draftPdf = await page.request.get(`${BASE}/rapportages/${reportId}/pdf`);
assert.equal(draftPdf.status(), 200);
assert.equal(draftPdf.headers()["content-type"], "application/pdf");
assert.ok((await draftPdf.body()).subarray(0, 5).toString() === "%PDF-");
ok("concept-PDF");

// 7. Goedkeuren → vast
await page.getByRole("button", { name: "Goedkeuren" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Goedkeuren" }).click();
await toast(page, "Rapportage goedgekeurd.");
await page.getByText("Deze rapportage is goedgekeurd en ligt vast.").waitFor();
assert.ok(await summary.getByLabel(/Tekst van Managementsamenvatting/).isDisabled(), "goedgekeurd = niet meer bewerkbaar");
ok("goedkeuren legt versie vast; bouwer alleen-lezen");

// 8. Delen met de klant
await page.getByRole("button", { name: "Delen met klant" }).click();
const sd = page.getByRole("dialog", { name: "Delen met de klant" });
await sd.getByRole("button", { name: "Link maken" }).click();
const link = await sd.getByLabel("Gedeelde link").inputValue();
assert.match(link, /\/r\/[A-Za-z0-9_-]{20,}$/);
await sd.getByRole("button", { name: "Klaar" }).click();
const shareUrl = BASE + new URL(link).pathname;
ok("deellink aangemaakt");

// 9. Publieke pagina (mobiel, zonder inloggen) en PDF
const pubCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pub = await pubCtx.newPage();
pub.on("pageerror", (e) => errors.push(e.message));
await pub.goto(shareUrl);
await pub.getByText("Een sterke maand met meer bezoekers dan ooit.").waitFor();
await pub.getByText(COMPANY).first().waitFor();
assert.equal(await pub.getByText("Input nodig").count(), 0, "geen interne kenmerken op de publieke pagina");
assert.equal(await pub.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, "geen horizontaal scrollen op mobiel");
await shot(pub, "rapportage-publiek");
const pdf = await pub.request.get(shareUrl + "/pdf");
assert.equal(pdf.status(), 200);
assert.equal(pdf.headers()["content-type"], "application/pdf");
ok("publieke link werkt mobiel zonder inloggen; PDF te downloaden");

// 10. Heropenen: gedeelde versie blijft hetzelfde
await page.goto(reportUrl);
await page.getByRole("button", { name: "Heropenen" }).click();
await toast(page, "Rapportage heropend.");
await summary.getByLabel(/Tekst van Managementsamenvatting/).fill("Nieuwe concepttekst die nog niet gedeeld is.");
await saved();
await pub.reload();
await pub.getByText("Een sterke maand met meer bezoekers dan ooit.").waitFor();
assert.equal(await pub.getByText("Nieuwe concepttekst").count(), 0, "wijzigingen na heropenen zijn niet zichtbaar via de oude link");
ok("heropenen: gedeelde versie blijft ongewijzigd");

// 11. Deellink intrekken (tab Delen) → klant ziet melding; weergaven geteld
await page.reload();
await page.getByRole("tab", { name: /Delen/ }).click();
await page.getByRole("list", { name: "Gedeelde links" }).getByText(/2× bekeken/).waitFor();
await page.getByRole("button", { name: "Intrekken" }).click();
await toast(page, "Link ingetrokken.");
await pub.reload();
await pub.getByRole("heading", { name: "Deze link is ingetrokken" }).waitFor();
assert.equal((await pub.request.get(shareUrl + "/pdf")).status(), 410);
await pubCtx.close();
ok("weergaven geteld; ingetrokken link toont nette melding en geen PDF");

// 12. Opslaan als sjabloon
await page.getByRole("tab", { name: "Bouwer" }).click();
await page.getByRole("button", { name: "Meer acties" }).click();
await page.getByRole("menuitem", { name: "Opslaan als sjabloon" }).click();
const td = page.getByRole("dialog", { name: "Opslaan als sjabloon" });
await td.getByLabel("Naam").fill(`Sjabloon ${COMPANY}`);
await td.getByRole("button", { name: "Sjabloon opslaan" }).click();
await toast(page, "Sjabloon opgeslagen op basis van deze rapportage");
await page.goto(BASE + "/rapportages/sjablonen");
await page.getByRole("link", { name: new RegExp(`Sjabloon ${COMPANY}`) }).click();
await page.getByRole("group", { name: /Belangrijkste resultaten/ }).waitFor();
assert.equal(await page.getByLabel("Bezoekers deze periode").count(), 0, "sjabloon bevat geen cijfers");
ok("rapportage opgeslagen als sjabloon zonder ingevulde cijfers");

// 13. Planning: terugkerende rapportage zet de afgelopen periode klaar
await page.goto(BASE + "/rapportages/planning");
await page.getByRole("button", { name: "Terugkerende rapportage" }).click();
const pd = page.getByRole("dialog", { name: "Terugkerende rapportage" });
await pd.getByLabel("Titel").fill(`Maandrapportage ${RUN}`);
await pd.getByLabel("Klant").selectOption({ label: COMPANY });
await pd.getByLabel("Eerste periode vanaf").fill(prevStart);
await pd.getByRole("button", { name: "Opslaan" }).click();
await toast(page, "De rapportage voor de afgelopen periode is klaargezet.");
await page.getByRole("table", { name: "Terugkerende rapportages" }).getByText(`Maandrapportage ${RUN}`).waitFor();
await page.getByRole("table", { name: "Terugkerende rapportages" }).getByRole("button", { name: `Acties voor Maandrapportage ${RUN}` }).click();
await page.getByRole("menuitem", { name: "Afgelopen periode nu aanmaken" }).click();
await toast(page, "bestaat al");
ok("planning zet de rapportage voor de afgelopen periode klaar, zonder dubbele");

// 14. Klantkaart: rapportagearchief
await page.goto(`${BASE}/klanten/${clientId}`);
await page.getByRole("tab", { name: /Rapportages/ }).click();
const list = page.getByRole("list", { name: "Rapportages bij deze klant" });
await list.getByText(`Maandrapportage ${RUN} ${prevLabel}`).waitFor();
assert.equal(await list.getByRole("listitem").count(), 2);
ok("klantkaart toont het rapportagearchief");

// 15. Rechten: medewerker zonder toewijzing ziet de rapportage niet
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
// De SEO-input staat op de medewerker → die rapportage ziet hij wel; de planningsrapportage niet.
await emp.goto(reportUrl);
await emp.getByRole("group", { name: /SEO-prestaties/ }).waitFor();
const scheduledHref = await list.getByRole("link", { name: new RegExp(`Maandrapportage ${RUN}`) }).getAttribute("href");
assert.equal((await emp.goto(BASE + scheduledHref)).status(), 404, "rapportage buiten bereik → 404");
assert.equal((await emp.request.get(`${BASE}${scheduledHref}/pdf`)).status(), 403);
await empCtx.close();
ok("rechten: medewerker ziet alleen rapportages waarvoor input van hem gevraagd is");

// 16. Verwijderen → prullenbak
await page.goto(reportUrl);
await page.getByRole("button", { name: "Meer acties" }).click();
await page.getByRole("menuitem", { name: "Verwijderen" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Verwijderen" }).click();
await page.waitForURL(/\/rapportages$/);
await page.goto(BASE + "/prullenbak");
await page.getByText(`${COMPANY} ${prevLabel}`).first().waitFor();
ok("rapportage naar de prullenbak");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log(`Rapportages: alle stappen geslaagd (${reportId}).`);
