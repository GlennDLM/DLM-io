# Fase 2 – Authenticatie, rollen en rechten

**Masterplan:** v2 §4 (rollen en toegangsrechten), §34 (beveiliging), §36 fase 2.
**Status:** gebouwd en getest. Wacht op akkoord; daarna wordt de fase in de roadmap als afgerond gemarkeerd.

## 1. Inventarisatie
Startpunt was fase 1:
- er was geen login;
- er was alleen een tijdelijke wachtwoordpoort (HTTP Basic) voor de online omgeving;
- het auditlog was append-only, maar zonder gebruiker als actor.

Eerst is het open punt uit fase 1 opgelost: het formulier dat soms dubbel in de pagina stond. De oorzaak was het laadscherm (`loading.tsx`) van de routegroep. Bij doorverwijzingen of snelle navigatie bleef daardoor een tweede kopie van de pagina staan. Het laadscherm is verwijderd. Sindsdien slagen alle testsuites herhaald.

## 2. Gebouwde functionaliteit

### Inloggen en accounts
- **Inloggen** met e-mail en wachtwoord. De foutmelding verraadt niet of een e-mailadres bestaat (gelijke melding en gelijke responstijd).
- **Tweestapsverificatie (TOTP):**
  - instellen met QR-code of handmatige sleutel;
  - 8 eenmalige herstelcodes, opnieuw aan te maken;
  - verplicht per rol (standaard super admin en admin). Wie 2FA moet hebben, kan pas verder na het instellen.
- **Uitnodigingen**, want er is geen openbare registratie. Een beheerder nodigt uit met naam, e-mail, functie, basisrol, aanvullende rollen en eventueel toegang van/tot. De uitnodiging is 7 dagen geldig en eenmalig te gebruiken.
- **Wachtwoord vergeten / herstellen:**
  - de herstellink is 2 uur geldig en eenmalig;
  - na herstel worden alle sessies beëindigd;
  - zonder e-mailprovider maakt een beheerder de herstellink aan.
- **Eerste installatie (`/setup`):** maakt de eerste super admin aan. Dit kan alleen zolang er nog geen gebruikers zijn; online is daarvoor de geheime `SETUP_TOKEN` nodig.
- **Mijn account:**
  - profiel en wachtwoord wijzigen (andere sessies worden daarbij beëindigd);
  - 2FA beheren;
  - ingelogde apparaten bekijken en beëindigen.

### Sessies en beveiliging
- **Sessies** staan in de database; alleen een SHA-256-hash van het token wordt opgeslagen. Het cookie is httpOnly, Secure (online) en SameSite=Lax. Een sessie verloopt na 7 dagen inactiviteit en uiterlijk na 30 dagen. Na de 2FA-code krijg je een nieuw token (tokenrotatie).
- **Vergrendeling:** na 5 mislukte pogingen (wachtwoord of 2FA-code) is het account 15 minuten vergrendeld.
- **Wachtwoorden:** opgeslagen met Argon2id, minimaal 12 tekens, met een controle op voorspelbare wachtwoorden en op het eigen e-mailadres.
- **2FA-sleutels:** versleuteld opgeslagen (AES-256-GCM, sleutel afgeleid van `AUTH_SECRET`).

### Rollen en rechten
- **Rechtenmodel:** per onderdeel en handeling (bekijken, aanmaken, bewerken, verwijderen, herstellen, exporteren, toewijzen, goedkeuren, publiceren). Elk recht heeft een bereik: volledige organisatie, eigen vakgebied, eigen team, toegewezen of alleen eigen. Er zijn 24 onderdelen, samen 134 rechten.
- **Standaardrollen** volgens masterplan §4: Super admin, Admin, Financieel beheerder, Teamlead, Projectleider, Medewerker, Stagiair en Freelancer. Basisrol en aanvullende rollen zijn los van elkaar te kiezen, en functie ≠ rol.
- **Eigen rollen** aanmaken (leeg of als kopie) en de rechtenmatrix aanpassen, zonder code.
- **Beschermregels**, allemaal server-side afgedwongen:
  - alleen een super admin maakt, wijzigt of degradeert een super admin;
  - de laatste actieve super admin kan niet worden geblokkeerd, gedeactiveerd of gedegradeerd;
  - niemand kent rechten toe die hoger zijn dan de eigen rechten (ook niet via een breder bereik);
  - je kunt jezelf niet blokkeren;
  - standaardrollen zijn alleen door een super admin aan te passen; de rol super admin is niet aanpasbaar.

### Rechtencontrole
- **Server-side** in iedere pagina (`requirePagePermission`) en serveractie (`requireActionPermission`). Zonder recht geeft een pagina een 404 en een actie een nette foutmelding. Rechtstreeks een URL of serveractie aanroepen helpt dus niet.
- **In de interface:** menu, snelle acties, knoppen en formulieren tonen alleen wat de gebruiker mag.
- **Tijdelijke toegang:** buiten de toegangsperiode (bijvoorbeeld na het einde van een stage) is inloggen niet meer mogelijk en worden bestaande sessies ongeldig. Werk en historie blijven bewaard.

### Beheerschermen
- **Instellingen** met tabbladen: Algemeen, Gebruikers, Rollen & rechten, Beveiliging, Logboek en Prullenbak.
- **Gebruikers:** zoeken en filteren, uitnodigen, bewerken (zijpaneel), blokkeren of deblokkeren, uit dienst melden, uitnodigings- of herstellink aanmaken, alle sessies beëindigen en 2FA resetten (alleen met beveiligingsrechten).
- **Beveiliging:** het beleid in één overzicht, een status (e-mail ingesteld, gebruikers zonder 2FA) en alle actieve sessies, te beëindigen met beveiligingsrechten.
- **Logboek:**
  - twee aparte tabbladen: *Wijzigingen* (recht `auditlog.bekijken`, ook voor admin) en *Inloggen & beveiliging* (recht `beveiligingslog.bekijken`, alleen super admin);
  - zoeken, paginering en details per wijziging;
  - append-only, met een trigger in de database.
- **Prullenbak:** herstellen. Definitief verwijderen kan alleen met een apart recht (standaard alleen super admin), na 30 dagen bewaartermijn en na het typen van VERWIJDEREN.

### Interface
- Loginschermen in de huisstijl (Raspberry-vlak met merkpatroon), ook goed op mobiel.
- Het gebruikersmenu toont naam, e-mail en rollen, met links naar Mijn account en Uitloggen.
- Het dashboard begroet je met je voornaam.

## 3. Database
Migratie `authenticatie_rollen_rechten` maakt deze tabellen aan:
- `users`, `roles`, `role_permissions`, `user_roles`, `sessions` en `auth_tokens`;
- de enums `UserStatus` en `AuthTokenType`.

De seed maakt ontbrekende standaardrollen aan, maar overschrijft nooit rollen die in de app zijn aangepast. De auditlog-regels krijgen een `actor_id`. Er staat geen foreign key op, omdat het log nooit mag wijzigen.

## 4. Omgevingsvariabelen (nieuw)

| Naam | Verplicht | Doel |
|---|---|---|
| `AUTH_SECRET` | ja (min. 32 tekens) | Versleuteling van 2FA-sleutels. **Nooit wijzigen** na gebruik. |
| `SETUP_TOKEN` | online, eenmalig | Geheime code voor `/setup`. Na de setup mag hij weg. |
| `APP_URL` | aanbevolen | Vaste basis voor links in e-mails (wachtwoord vergeten). |
| `RESEND_API_KEY`, `MAIL_FROM` | optioneel | E-mail versturen. Zonder deze twee delen beheerders de links zelf. |

## 5. Tests
- `npm test`: **17 unit-tests geslaagd**:
  - opmaak (fase 1);
  - rechtenlogica: samenvoegen van bereik, super admin, "niet hoger dan eigen rechten", en de standaardrollen volgens het masterplan;
  - beleid: tijdelijke toegang, vergrendeling en wachtwoordregels.
- `tests/e2e/auth.mjs`: **15 controles, twee keer achter elkaar volledig geslaagd** op een lege testdatabase:
  - setup met wachtwoordvalidatie;
  - verplichte 2FA, met doorsturen vanaf andere pagina's;
  - 2FA instellen met herstelcodes;
  - uitloggen;
  - neutrale foutmelding bij inloggen;
  - inloggen met 2FA;
  - uitnodigen;
  - uitnodiging accepteren;
  - medewerker ziet geen beheer en krijgt een 404 op alle beheer-URL's;
  - uitnodigingslink werkt maar één keer;
  - laatste super admin beschermd;
  - rechtenmatrix opslaan;
  - blokkeren beëindigt sessies direct;
  - deblokkeren en herstellink;
  - vergrendeling na 5 pogingen;
  - logboek gescheiden in wijzigingen en beveiliging;
  - Mijn account;
  - mobiele login zonder horizontale scroll.
- `tests/e2e/smoke.mjs` (fase 1, nu ingelogd): **15 controles, drie keer achter elkaar volledig geslaagd**.
- typecheck, lint en build: geslaagd.

## 6. Beperkingen en openstaande punten
1. **E-mail:** zonder `RESEND_API_KEY` worden uitnodigingen en herstellinks niet gemaild. Beheerders kopiëren de link en delen hem zelf. Bij "wachtwoord vergeten" krijgt de gebruiker dan het advies een beheerder te vragen.
2. **Bereik van rechten** (team, vakgebied, toegewezen) wordt opgeslagen en getoond. Toepassen op data, zoals "alleen eigen klanten", gebeurt per module vanaf fase 4, zodra die data bestaat.
3. **Medewerkersprofielen** (afdeling, vakgebied, leidinggevende, uren): fase 3.
4. **Persoonlijke voorkeuren** (thema, kleurindeling) staan nog in de browser; in fase 3 komen ze per gebruiker in de database.
5. **Wachtwoordpoort (HTTP Basic):** kan weg zodra de eerste super admin is aangemaakt. Verwijder daarvoor in Vercel de variabelen `BASIC_AUTH_USER` en `BASIC_AUTH_PASSWORD`.
6. **Previews delen de database met productie.** Een preview-build voert migraties uit op dezelfde Neon-database. De migraties van deze fase voegen alleen toe, dus de huidige live-versie blijft werken. Advies voor later: een aparte Neon-branch voor previews.
7. **Lettertype Lufga:** ingebouwd (zelf gehost, woff2). Houd de repository privé vanwege de fontlicentie.

## 7. Livegang van deze fase
1. Zet in Vercel *Environment Variables* (Production en Preview): `AUTH_SECRET` (nieuw, willekeurig), `SETUP_TOKEN` (willekeurig, minimaal 16 tekens) en `APP_URL`.
2. Voeg branch `fase-2-authenticatie` samen met `main`; Vercel deployt en voert de migratie uit.
3. Open `/setup`, vul de setupcode in en maak je super-adminaccount aan. Stel daarna 2FA in.
4. Nodig collega's uit via Instellingen → Gebruikers.
5. Verwijder `BASIC_AUTH_USER` en `BASIC_AUTH_PASSWORD` (en eventueel `SETUP_TOKEN`) en deploy opnieuw.
