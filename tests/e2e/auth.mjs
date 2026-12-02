// End-to-end test fase 2 (authenticatie, rollen, rechten).
// Vereist een LEGE database met migraties + seed. Gebruik:
//   BASE_URL=http://localhost:3200 STATE=/pad/state.json SHOTS=map node tests/e2e/auth.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const { TOTP, Secret } = require("otpauth");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const ok = (m) => console.log("✓", m);
const ADMIN = { name: "Test Beheerder", email: "beheer@voorbeeld.test", password: "Een-lang-test-wachtwoord-2026" };
const EMP = { name: "Test Medewerker", email: "medewerker@voorbeeld.test", password: "Zonnig-voorjaar-in-Groningen-2026" };
let adminSecret = "";

const totp = (secret) => new TOTP({ secret: Secret.fromBase32(secret.replace(/\s/g, "")), digits: 6, period: 30 }).generate();
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const greeting = /^Goede(morgen|middag|navond), /;

const browser = await chromium.launch();
const errors = [];
const newPage = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return { ctx, page };
};

async function login(page, { email, password }, secret) {
  await page.goto(BASE + "/login");
  await page.getByLabel("E-mailadres").fill(email);
  await page.getByLabel("Wachtwoord").fill(password);
  await page.getByRole("button", { name: "Inloggen" }).click();
  if (secret) {
    await page.getByLabel("Code uit je authenticator-app").waitFor();
    await page.getByLabel("Code uit je authenticator-app").fill(totp(secret));
    await page.getByRole("button", { name: "Bevestigen" }).click();
  }
  await page.getByRole("heading", { name: greeting }).waitFor();
}

// 1. Setup eerste super admin
const A = await newPage();
let page = A.page;
await page.goto(BASE + "/");
await page.waitForURL(/\/setup$/);
await shot(page, "f2-01-setup");
await page.getByLabel("Je naam").fill(ADMIN.name);
await page.getByLabel("E-mailadres").fill(ADMIN.email);
await page.getByLabel("Nieuw wachtwoord").fill("kort");
await page.getByLabel("Herhaal wachtwoord").fill("kort");
await page.getByRole("button", { name: "Super admin aanmaken" }).click();
await page.getByText("Minimaal 12 tekens").waitFor();
await page.getByLabel("Nieuw wachtwoord").fill(ADMIN.password);
await page.getByLabel("Herhaal wachtwoord").fill(ADMIN.password);
await page.getByRole("button", { name: "Super admin aanmaken" }).click();
await page.waitForURL(/\/account\/tweestapsverificatie$/);
ok("setup: validatie wachtwoord en eerste super admin aangemaakt");

// 2. Verplichte 2FA voor super admin
await page.goto(BASE + "/instellingen");
await page.waitForURL(/\/account\/tweestapsverificatie$/);
ok("2FA verplicht: andere pagina's sturen terug naar instellen");
await shot(page, "f2-02-2fa-instellen");
adminSecret = (await page.getByTestId("totp-secret").innerText()).replace(/\s/g, "");
await page.getByLabel("Code uit je app").fill("000000");
await page.getByRole("button", { name: "Bevestigen en inschakelen" }).click();
await page.getByText("Onjuiste code").waitFor();
await page.getByLabel("Code uit je app").fill(totp(adminSecret));
await page.getByRole("button", { name: "Bevestigen en inschakelen" }).click();
await page.getByLabel("Herstelcodes").waitFor();
assert.equal(await page.getByLabel("Herstelcodes").getByRole("listitem").count(), 8);
await shot(page, "f2-03-herstelcodes");
await page.getByRole("link", { name: "Verder naar de Workspace" }).click();
await page.getByRole("heading", { name: greeting }).waitFor();
ok("2FA ingeschakeld met QR/sleutel, 8 herstelcodes getoond");

// 3. Uitloggen, foutief en correct inloggen met 2FA
await page.getByRole("button", { name: "Gebruikersmenu" }).click();
await page.getByRole("menuitem", { name: "Uitloggen" }).click();
await page.getByText("Je bent uitgelogd.").waitFor();
await page.getByLabel("E-mailadres").fill(ADMIN.email);
await page.getByLabel("Wachtwoord").fill("verkeerd-wachtwoord");
await page.getByRole("button", { name: "Inloggen" }).click();
await page.getByText("E-mailadres of wachtwoord klopt niet.").waitFor();
await page.getByLabel("E-mailadres").fill("bestaatniet@voorbeeld.test");
await page.getByLabel("Wachtwoord").fill("verkeerd-wachtwoord");
await page.getByRole("button", { name: "Inloggen" }).click();
await page.getByText("E-mailadres of wachtwoord klopt niet.").waitFor();
await shot(page, "f2-04-login-fout");
await login(page, ADMIN, adminSecret);
ok("uitloggen; foutmelding verraadt niet of een adres bestaat; inloggen met 2FA");

// 4. Medewerker toevoegen en direct uitnodigen (via Team)
await page.goto(BASE + "/team");
await page.getByRole("button", { name: "Medewerker toevoegen" }).click();
const dlg = page.getByRole("dialog", { name: "Medewerker toevoegen" });
await dlg.getByLabel("Voornaam").fill("Test");
await dlg.getByLabel("Achternaam").fill("Medewerker");
await dlg.getByLabel("Zakelijk e-mailadres").fill(EMP.email);
await dlg.getByLabel("Functie").fill("Online marketeer");
await dlg.getByLabel("Basisrol").selectOption({ label: "Medewerker" });
await dlg.getByLabel("Direct uitnodigen").check();
await dlg.getByRole("button", { name: "Toevoegen" }).click();
const inviteLink = await page.getByTestId("access-link").inputValue();
assert.match(inviteLink, /\/uitnodiging\//);
await shot(page, "f2-05-uitnodiging");
await page.getByRole("button", { name: "Klaar" }).click();
await page.goto(BASE + "/gebruikers");
await page.getByRole("cell", { name: /Test Medewerker medewerker@/ }).waitFor();
ok("medewerker toegevoegd en uitgenodigd; uitnodigingslink beschikbaar (zonder e-mailprovider)");

// 5. Medewerker activeert account en ziet alleen eigen onderdelen
const B = await newPage();
const emp = B.page;
await emp.goto(inviteLink.replace(/^https?:\/\/[^/]+/, BASE));
await emp.getByRole("heading", { name: "Welkom, Test" }).waitFor();
await emp.getByLabel("Nieuw wachtwoord").fill(EMP.password);
await emp.getByLabel("Herhaal wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Account activeren" }).click();
await emp.getByRole("heading", { name: greeting }).waitFor();
const empNav = emp.getByRole("navigation", { name: "Hoofdmenu" });
assert.equal(await empNav.getByRole("link", { name: /Instellingen/ }).count(), 0, "medewerker ziet geen Instellingen");
for (const path of ["/gebruikers", "/rollen", "/instellingen", "/auditlog", "/beveiliging", "/prullenbak"]) {
  const res = await emp.goto(BASE + path);
  assert.equal(res.status(), 404, `${path} moet 404 geven voor medewerker`);
}
await emp.goto(BASE + "/");
await shot(emp, "f2-06-medewerker-dashboard");
ok("uitnodiging geaccepteerd; medewerker ziet geen beheer en krijgt 404 op beheer-URL's");

// 6. Uitnodigingslink is eenmalig
const C = await newPage();
await C.page.goto(inviteLink.replace(/^https?:\/\/[^/]+/, BASE));
await C.page.getByText("Deze uitnodiging is ongeldig of verlopen").waitFor();
await C.ctx.close();
ok("uitnodigingslink werkt maar één keer");

// 7. Laatste super admin beschermd
await page.goto(BASE + "/gebruikers");
await page.getByRole("button", { name: "Acties voor Test Beheerder" }).click();
assert.equal(await page.getByRole("menuitem", { name: "Blokkeren" }).count(), 0, "eigen account niet te blokkeren");
await page.getByRole("menuitem", { name: "Profiel en rollen bewerken" }).click();
const panel = page.getByRole("dialog", { name: /Test Beheerder bewerken/ });
await panel.getByLabel("Basisrol").selectOption({ label: "Admin" });
await panel.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Dit is de laatste actieve super admin").waitFor();
await panel.getByRole("button", { name: "Annuleren" }).click();
ok("laatste super admin kan niet worden gedegradeerd; eigen account niet te blokkeren");

// 8. Rechten van een rol aanpassen (wordt gelogd)
await page.goto(BASE + "/rollen?rol=medewerker");
await page.getByLabel("Klanten: Exporteren").check();
await page.getByRole("button", { name: "Opslaan" }).click();
await page.getByText("Rol opgeslagen.").waitFor();
await page.reload();
assert.ok(await page.getByLabel("Klanten: Exporteren").isChecked());
await shot(page, "f2-07-rollen");
await page.goto(BASE + "/rollen?rol=super_admin");
await page.getByText("Super admins hebben altijd volledige toegang").waitFor();
ok("rechtenmatrix: wijziging opgeslagen; super admin-rol niet aanpasbaar");

// 9. Medewerker blokkeren → sessie direct ongeldig
await page.goto(BASE + "/gebruikers");
await page.getByRole("button", { name: "Acties voor Test Medewerker" }).click();
await page.getByRole("menuitem", { name: "Blokkeren" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Blokkeren" }).click();
await page.getByText("Test Medewerker is geblokkeerd.").waitFor();
await emp.goto(BASE + "/");
await emp.waitForURL(/\/login/);
await emp.getByLabel("E-mailadres").fill(EMP.email);
await emp.getByLabel("Wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Inloggen" }).click();
await emp.getByText("Dit account is niet actief").waitFor();
ok("blokkeren beëindigt sessies direct; inloggen geweigerd");

// 10. Deblokkeren, herstellink, nieuw wachtwoord
await page.getByRole("button", { name: "Acties voor Test Medewerker" }).click();
await page.getByRole("menuitem", { name: "Opnieuw activeren" }).click();
await page.getByText("Test Medewerker is geactiveerd.").waitFor();
await page.getByRole("button", { name: "Acties voor Test Medewerker" }).click();
await page.getByRole("menuitem", { name: "Herstellink aanmaken" }).click();
const resetLink = await page.getByTestId("access-link").inputValue();
await page.getByRole("button", { name: "Klaar" }).click();
await emp.goto(resetLink.replace(/^https?:\/\/[^/]+/, BASE));
EMP.password = "Herfst-aan-de-Hondsrug-2026";
await emp.getByLabel("Nieuw wachtwoord").fill(EMP.password);
await emp.getByLabel("Herhaal wachtwoord").fill(EMP.password);
await emp.getByRole("button", { name: "Wachtwoord opslaan" }).click();
await emp.getByText("Je wachtwoord is gewijzigd.").waitFor();
await login(emp, EMP);
ok("deblokkeren en wachtwoordherstel via herstellink");

// 11. Vergrendeling na 5 mislukte pogingen
const D = await newPage();
for (let i = 0; i < 5; i++) {
  await D.page.goto(BASE + "/login");
  await D.page.getByLabel("E-mailadres").fill(EMP.email);
  await D.page.getByLabel("Wachtwoord").fill("fout-" + i);
  await D.page.getByRole("button", { name: "Inloggen" }).click();
  await D.page.getByText("E-mailadres of wachtwoord klopt niet.").waitFor();
}
await D.page.getByLabel("Wachtwoord").fill(EMP.password);
await D.page.getByRole("button", { name: "Inloggen" }).click();
await D.page.getByText(/Te veel mislukte pogingen/).waitFor();
await D.ctx.close();
ok("account 15 minuten vergrendeld na 5 mislukte pogingen (ook met juist wachtwoord)");

// 12. Logboek: wijzigingen en beveiliging gescheiden
await page.goto(BASE + "/auditlog?tab=beveiliging");
await page.getByRole("cell", { name: /Mislukte inlogpoging/ }).first().waitFor();
await page.getByRole("cell", { name: /geblokkeerd na 5 mislukte pogingen/ }).first().waitFor();
await page.getByRole("cell", { name: /Rol Medewerker bijgewerkt/ }).first().waitFor();
await shot(page, "f2-08-logboek");
await page.goto(BASE + "/auditlog?tab=wijzigingen");
assert.equal(await page.getByRole("cell", { name: /Mislukte inlogpoging/ }).count(), 0);
ok("logboek toont inlog- en beveiligingsgebeurtenissen apart van wijzigingen");

// 13. Mijn account: sessies van andere apparaten
await page.goto(BASE + "/account");
await page.getByText("Dit apparaat").waitFor();
await shot(page, "f2-09-account");
ok("Mijn account toont profiel, 2FA en ingelogde apparaten");

// 14. Mobiel: loginpagina zonder horizontale scroll
const M = await browser.newContext({ ...devices["iPhone 13"] });
const mp = await M.newPage();
await mp.goto(BASE + "/login");
assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
await shot(mp, "f2-10-mobiel-login");
await M.close();
ok("mobiele loginpagina zonder horizontale scroll");

if (process.env.STATE) {
  await A.ctx.storageState({ path: process.env.STATE });
  writeFileSync(process.env.STATE + ".secret", adminSecret);
}
assert.deepEqual(errors, [], "geen JavaScript-fouten");
await browser.close();
console.log("Alle fase-2-tests geslaagd.");
