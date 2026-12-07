// End-to-end test fase 5 (takenmanagement en meldingen).
// Draai NA auth.mjs → team.mjs → klanten.mjs (gebruikt de super admin en medewerker "Klant Tester"):
//   BASE_URL=… STATE=/pad/state.json SHOTS=map node tests/e2e/taken.mjs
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
const amsterdam = (offsetDays) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date(Date.now() + offsetDays * 86_400_000));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: STATE });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const toast = (p, t) => p.getByText(t, { exact: false }).first().waitFor();

// 1. Mijn werk: snel een eigen taak toevoegen
await page.goto(BASE + "/mijn-werk");
await page.getByText("Geen open taken").waitFor();
await page.getByRole("textbox", { name: "Snel een taak toevoegen" }).fill("Offerte Bakkerij nalopen");
await page.getByRole("button", { name: "Toevoegen" }).click();
await page.getByRole("region", { name: "Zonder deadline" }).or(page.getByLabel("Zonder deadline")).getByText("Offerte Bakkerij nalopen").waitFor();
const privateUrl = BASE + (await page.getByRole("link", { name: "Offerte Bakkerij nalopen" }).getAttribute("href"));
ok("Mijn werk: snel een taak toevoegen (gegroepeerd per deadline)");

// 2. Volledige taak voor een collega, met klant, deadline, prioriteit en herhaling
await page.goto(BASE + "/taken");
await page.getByRole("button", { name: "Nieuwe taak" }).click();
let dlg = page.getByRole("dialog", { name: "Nieuwe taak" });
await dlg.getByRole("button", { name: "Taak aanmaken" }).click();
await dlg.getByText("Geef de taak een titel").waitFor();
await dlg.getByLabel("Titel").fill("Social posts december");
await dlg.getByLabel("Omschrijving").fill("Drie posts voor de feestdagen, inclusief visual.");
await dlg.getByLabel("Verantwoordelijke").selectOption({ label: "Klant Tester" });
await dlg.getByLabel("Deadline").fill(amsterdam(1));
await dlg.getByLabel("Prioriteit").selectOption({ label: "Hoog" });
await dlg.getByLabel("Klant", { exact: true }).selectOption({ label: "Studio Oost" });
await dlg.getByLabel("Soort werk").selectOption({ label: "Contractwerk" });
await dlg.getByLabel("Geschatte tijd (uren)").fill("2,5");
await dlg.getByLabel("Herhalen").selectOption({ label: "Iedere maand" });
await dlg.getByRole("button", { name: "Taak aanmaken" }).click();
await page.getByRole("heading", { name: "Social posts december", level: 1 }).waitFor();
const taskUrl = page.url();
await page.getByText("Iedere maand").first().waitFor();
await page.getByText("2,5 uur").waitFor();
await page.getByText("morgen").first().waitFor();
ok("taak aangemaakt met verantwoordelijke, klant, deadline, prioriteit, soort werk, schatting en herhaling");

// 3. Checklist en subtaak
await page.getByLabel("Checklistpunt").fill("Teksten schrijven");
await page.getByLabel("Checklistpunt").press("Enter");
await page.getByRole("checkbox", { name: "Teksten schrijven" }).waitFor();
await page.getByLabel("Checklistpunt").fill("Visuals laten maken");
await page.getByLabel("Checklistpunt").press("Enter");
await page.getByRole("checkbox", { name: "Visuals laten maken" }).waitFor();
await page.getByRole("checkbox", { name: "Teksten schrijven" }).check();
await page.getByText("1 van 2 gedaan").waitFor();
await page.getByLabel("Nieuwe subtaak").fill("Visual kerstpost");
await page.getByLabel("Nieuwe subtaak").press("Enter");
await page.getByRole("list", { name: "Subtaken" }).getByText("Visual kerstpost").waitFor();
ok("checklist (afvinken met voortgang) en subtaak");

// 4. Reactie met @vermelding via het keuzelijstje
const box = page.getByLabel("Reactie");
await box.click();
await box.pressSequentially("Kun jij meekijken @Ser");
await page.getByRole("listbox", { name: "Collega noemen" }).getByRole("option", { name: "Serena de Leo" }).waitFor();
await box.press("Enter");
assert.match(await box.inputValue(), /@Serena de Leo $/);
await box.pressSequentially("? Dank je!");
await page.getByRole("button", { name: "Plaatsen" }).click();
await toast(page, "1 collega krijgt een melding");
await page.getByRole("list", { name: "Reacties" }).getByText("@Serena de Leo").waitFor();
await page.getByRole("list", { name: "Betrokkenen" }).getByText("Serena de Leo").waitFor();
ok("@vermelding met keuzelijst; genoemde collega wordt betrokkene en krijgt een melding");

// 5. Status ter controle (en Goedgekeurd mag een admin wel)
await page.getByLabel("Status").first().selectOption({ label: "Ter controle" });
await toast(page, "Status: Ter controle.");
await page.getByRole("list", { name: "Taaklogboek" }).getByText("Status: Te doen → Ter controle").waitFor();
await shot(page, "f5-01-taak");
ok("status gewijzigd en vastgelegd in het taaklogboek");

// 6. Kanbanbord: slepen naar een andere kolom
await page.goto(BASE + "/taken?weergave=alle&bord=1");
const card = page.getByRole("region", { name: "Ter controle" }).getByRole("link", { name: "Social posts december" });
await card.waitFor();
await page.getByRole("region", { name: "Ter controle" }).getByRole("listitem").filter({ hasText: "Social posts december" })
  .dragTo(page.getByRole("region", { name: "Wacht op klant" }));
await toast(page, "Status: Wacht op klant.");
await page.getByRole("region", { name: "Wacht op klant" }).getByRole("link", { name: "Social posts december" }).waitFor();
await shot(page, "f5-02-bord");
ok("kanbanbord: kaart naar andere kolom slepen wijzigt de status");

// 7. Medewerker: melding, Mijn werk, geen goedkeurrecht, afronden → herhaling
const empCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const emp = await empCtx.newPage();
emp.on("pageerror", (e) => errors.push(e.message));
await emp.goto(BASE + "/login");
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByRole("heading", { name: /^Goede/ }).waitFor();
await emp.getByRole("button", { name: /Meldingen \(\d+ ongelezen\)/ }).click();
await emp.getByText("Test Beheerder heeft je een taak gegeven: Social posts december").waitFor();
await emp.getByText("Deadline morgen: Social posts december").waitFor();
await emp.keyboard.press("Escape");
await emp.goto(BASE + "/mijn-werk");
await emp.getByRole("region", { name: "Komende 7 dagen" }).or(emp.getByLabel("Komende 7 dagen")).getByText("Social posts december").waitFor();
assert.equal((await emp.goto(privateUrl)).status(), 404, "eigen taak van een ander niet zichtbaar");
const search = await (await emp.request.get(BASE + "/api/zoeken?q=Offerte")).json();
assert.equal(search.results.filter((r) => r.kind === "task").length, 0, "zoeken lekt geen taken");
await emp.goto(taskUrl);
const empStatus = emp.getByLabel("Status").first();
assert.ok(await empStatus.locator('option[value="APPROVED"]').isDisabled(), "medewerker mag niet goedkeuren");
await empStatus.selectOption({ label: "Afgerond" });
// Hoofdtaak wacht op de open subtaak: eerst die afronden
await toast(emp, "Deze taak wacht nog op");
await emp.getByText("Visual kerstpost (subtaak)", { exact: false }).first().waitFor();
await emp.reload();
await emp.getByRole("checkbox", { name: "Visual kerstpost afronden" }).click();
await toast(emp, "Status: Afgerond.");
await emp.getByLabel("Status").first().selectOption({ label: "Afgerond" });
await toast(emp, "Volgende herhaling");
await emp.getByRole("list", { name: "Taaklogboek" }).getByText(/Volgende herhaling aangemaakt: T-\d+/).waitFor();
await empCtx.close();
ok("medewerker: melding + deadline, Mijn werk, geen goedkeurrecht, hoofdtaak wacht op subtaak, afronden maakt volgende herhaling");

// 8. Beheerder krijgt melding van afronding; herhaling staat met nieuwe deadline klaar
await page.goto(BASE + "/meldingen?filter=ongelezen");
await page.getByText("Klant Tester heeft afgerond: Social posts december").waitFor();
await page.getByRole("button", { name: "Alles gelezen" }).click();
await toast(page, "Alles gemarkeerd als gelezen.");
await page.goto(BASE + "/taken?weergave=herhalend");
await page.getByRole("list", { name: "Taken" }).getByRole("link", { name: "Social posts december" }).click();
await page.getByRole("heading", { name: "Social posts december", level: 1 }).waitFor();
assert.notEqual(page.url(), taskUrl, "nieuwe taak");
await page.getByText(/Automatisch aangemaakt als herhaling van T-\d+/).waitFor();
await page.getByRole("checkbox", { name: "Teksten schrijven" }).waitFor();
assert.equal(await page.getByRole("checkbox", { name: "Teksten schrijven" }).isChecked(), false, "checklist opnieuw open");
ok("afronding gemeld; volgende herhaling met nieuwe deadline en lege checklist");

// 9. Klantkaart toont de taken van de klant
await page.goto(BASE + "/klanten?q=Studio");
await page.getByRole("link", { name: /Studio Oost/ }).click();
await page.getByRole("tab", { name: /Taken/ }).click();
await page.getByRole("list", { name: "Taken bij deze klant" }).getByText("Social posts december").waitFor();
ok("tabblad Taken op de klantkaart");

// 10. Ctrl+K vindt taken; filters op de lijst
await page.keyboard.press("Control+k");
await page.getByRole("textbox", { name: "Zoeken" }).fill("Offerte Bakkerij");
await page.getByRole("option", { name: /Offerte Bakkerij nalopen.*Taak/ }).waitFor();
await page.keyboard.press("Escape");
await page.goto(BASE + "/taken?weergave=alle");
await page.getByLabel("Filter op prioriteit").selectOption({ label: "Hoog" });
await page.waitForURL(/prioriteit=HIGH/);
await page.getByRole("list", { name: "Taken" }).getByText("Social posts december").waitFor();
assert.equal(await page.getByRole("list", { name: "Taken" }).getByText("Offerte Bakkerij nalopen").count(), 0);
ok("zoeken (Ctrl+K) en filteren op prioriteit");

// 11. Verwijderen → prullenbak → herstellen
await page.goto(privateUrl);
await page.getByRole("button", { name: "Taak verwijderen" }).click();
await page.getByRole("button", { name: "Naar prullenbak" }).click();
await page.waitForURL(/\/taken$/);
await page.goto(BASE + "/prullenbak");
await page.getByRole("row", { name: /Offerte Bakkerij nalopen/ }).getByRole("button", { name: "Herstellen" }).click();
await toast(page, "“Offerte Bakkerij nalopen” is hersteld.");
ok("taak naar prullenbak en hersteld");

// 12. Persoonlijke e-mailvoorkeuren voor meldingen
await page.goto(BASE + "/account");
await page.getByRole("switch", { name: /E-mail: nieuwe reactie/ }).click();
await page.getByRole("button", { name: "Opslaan" }).last().click();
await toast(page, "Meldingsvoorkeuren opgeslagen.");
await page.reload();
assert.equal(await page.getByRole("switch", { name: /E-mail: nieuwe reactie/ }).getAttribute("aria-checked"), "true");
ok("e-mailvoorkeuren per soort melding worden bewaard");

// 13. Mobiel: geen horizontale scroll (bord scrolt binnen zijn eigen vak)
const mob = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
const m = await mob.newPage();
for (const path of ["/mijn-werk", "/taken", "/taken?bord=1&weergave=alle", taskUrl.replace(/^https?:\/\/[^/]+/, ""), "/meldingen"]) {
  await m.goto(BASE + path);
  await m.waitForLoadState("networkidle");
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${path}: horizontale scroll (${overflow}px)`);
}
await shot(m, "f5-03-mobiel");
await mob.close();
ok("mobiel zonder horizontale scroll (Mijn werk, taken, bord, taak, meldingen)");

assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-5-tests geslaagd.");
