# Fase 8 – Tools-omgeving en transfertool

**Masterplan:** v2 §19 (tools-omgeving, transfertool, toolbeheer), §36 fase 8.
**Status:** goedgekeurd en live (7 december 2026).

## 1. Inventarisatie
- **Tools** bestonden al als simpele lijst van externe links (Instellingen → Tools), met alleen naam, link, icoon en volgorde. Ze openden altijd in een nieuw tabblad.
- **De QR-generator** (qr.deleomedia.nl) stond er als externe tool in.
- **Ontbrekend:**
  - een overzichtspagina;
  - favorieten;
  - categorieën;
  - zichtbaarheid per rol of vakgebied;
  - interne tools;
  - een transfertool.

## 2. Gebouwd

### Tools-overzicht (`/tools`, masterplan §19.1)
- **Overzicht:** alle tools als tegels, met categorieën als filter en zoeken.
- **Favorieten** (ster) zijn persoonlijk en staan bovenaan, in het menu onder Tools en in de dashboardwidget.
  - Het menu toont je favorieten (of de eerste 8) en een link "Alle tools".
- **Labels per tool:** "In de Workspace", "Geopend in de Workspace" of "Externe tool".
- **Ctrl+K** vindt tools ook.

### Toolbeheer (Instellingen → Tools, masterplan §19.4)
- **Velden per tool:** naam, omschrijving, icoon, categorie, link, volgorde, actief/inactief.
- **Openen:** in een nieuw tabblad, of binnen de Workspace (in een frame, met een knop "Openen in nieuw tabblad" voor sites die dat blokkeren).
- **Zichtbaarheid:** per rol en per vakgebied. Niets aangevinkt betekent iedereen.
  - De server filtert: een beperkte tool komt niet in het menu, niet op de pagina en niet in de zoekfunctie van wie hem niet mag zien.
- **Externe links** moeten volledig en beveiligd zijn (https).
- **Interne tools** houden een vaste link; je kunt ze wel hernoemen, beperken, ordenen of uitzetten.

### Interne tools (voorbereiding op toekomstige tools, §19.3)
- **Transfertool** (zie hieronder).
- **UTM-generator:** campagnelinks met UTM-parameters, met voorinstellingen voor Meta, Google Ads, nieuwsbrief, LinkedIn en QR/drukwerk.
- **SEO-preview:** metatitel en -beschrijving met een Google-voorbeeld en lengtecontrole in pixels.
- **Wachtwoordgenerator:** wachtwoorden en wachtzinnen, lokaal in de browser (cryptografisch veilig, er wordt niets verstuurd).
- **Nieuwe interne tools** komen in `INTERNAL_TOOLS` (`src/lib/tools.ts`) met een pagina onder `/tools/<sleutel>`. De seed zet ze in het toolbeheer.

### Transfertool (`/tools/transfer`, masterplan §19.2)
- **Uploaden:**
  - meerdere bestanden, slepen of kiezen;
  - tot 5 GB per bestand en 20 GB per transfer (instelbaar);
  - met voortgangsbalk, maximaal 3 bestanden tegelijk.
- **Direct naar de opslag:** de browser uploadt en downloadt rechtstreeks via kortlevende, ondertekende links. Bestanden gaan dus niet door de server, zonder tijd- of geheugenlimiet.
- **Per transfer:**
  - titel, ontvangers (e-mail, optioneel) en een persoonlijk bericht;
  - geldigheid in dagen (maximaal 30, instelbaar);
  - optioneel wachtwoord;
  - koppeling aan klant en project;
  - melding bij de eerste download.
- **Na uploaden** controleert de server of elk bestand volledig is aangekomen. Daarna:
  - komt er een link, te kopiëren;
  - als e-mail is ingesteld, krijgen ontvangers een mail. Het wachtwoord staat daar nooit in.
- **Publieke downloadpagina** `/t/<code>` (zonder account):
  - **Ontwerp:** in de huisstijl en geschikt voor mobiel.
  - **Wachtwoord:** na 10 foute pogingen 15 minuten geblokkeerd. Het wachtwoord ontgrendelt de pagina 12 uur via een ondertekende cookie.
  - **Download:** iedere download wordt gecontroleerd en vastgelegd, en levert een downloadlink die 5 minuten geldig is. Het IP-adres wordt alleen gehasht opgeslagen.
  - **Nette meldingen** bij een verlopen, ingetrokken of onbekende link.
- **Historie:**
  - per transfer: bestanden, ontvangers, status en het downloadlog (wat en wanneer);
  - medewerkers zien hun eigen transfers, beheerders alles.
- **Intrekken:** de link werkt direct niet meer en de bestanden worden verwijderd. De historie blijft.
- **Automatisch opruimen:**
  - verlopen transfers verliezen hun bestanden;
  - afgebroken uploads worden na 24 uur verwijderd;
  - dit gebeurt dagelijks (Vercel Cron, `/api/cron/transfers`) en ook direct als iemand een verlopen link opent.
- **Kosten in de hand:** limieten per bestand, per transfer en voor de totale opslag (standaard 200 GB). Bij een volle opslag kan er pas weer iets worden verstuurd als oude transfers zijn verlopen of ingetrokken. Het verbruik staat in de tool.
- **Transferdomein:** met `TRANSFER_URL=https://transfer.deleomedia.nl` krijgen links dat adres.
  - Op dat domein zijn alleen de downloadpagina's bereikbaar.
  - De rest van de Workspace geeft daar 404.
  - De startpagina toont alleen uitleg.

### Opslag
- **Productie:** S3-compatibele opslag. **Cloudflare R2** wordt aanbevolen: daar kost downloadverkeer niets.
  - Eigen implementatie van de AWS-ondertekening (SigV4), zonder extra pakket.
  - Getest tegen de officiële AWS-voorbeeldwaarde.
- **Ontwikkeling en tests:** lokale map `.storage/`, die zich gedraagt als ondertekende links.
- **Zonder ingestelde opslag** zegt de transfertool dat eerlijk. Er wordt dan niets opgeslagen.

## 3. Gevonden en opgelost tijdens het testen
- **Gekozen bestanden verschenen niet.** De bestandslijst werd pas uitgelezen nadat het invoerveld was leeggemaakt. De lijst wordt nu direct gekopieerd.
- **Categorie leeg bij tools:** als het veld ontbrak, faalde de controle; het veld is nu echt optioneel. De https-controle is een losse, geteste functie geworden.

## 4. Database
- **Migratie `tools_en_transfers`:**
  - tools krijgen categorie, soort (intern/extern), vaste sleutel, openwijze en de rollen en vakgebieden die ze mogen zien;
  - nieuwe tabellen `tool_favorites`, `transfers`, `transfer_files` en `transfer_downloads`;
  - nieuwe rechten `transfers.bekijken/aanmaken/verwijderen`: Admin alles, Medewerker voor eigen transfers.
- **Migratie `transfer_wachtwoordblokkade`:** teller en blokkade voor foute wachtwoordpogingen.
- **Beide voegen alleen toe;** er wordt niets verwijderd of gewijzigd.

## 5. Tests
- `npm test`: **52 unit-tests geslaagd**, waarvan 4 nieuw:
  - S3-ondertekening tegen de AWS-referentie;
  - toolhelpers (zichtbaarheid, UTM, SEO, wachtwoorden);
  - bestandsgroottes;
  - https-controle voor tools.
- `tests/e2e/tools.mjs` (nieuw, na auth → team → klanten): **12/12**:
  1. overzicht met interne tools en zoeken;
  2. favorieten (blijven bewaard);
  3. interne tools werken;
  4. toolbeheer: https verplicht, beperking per rol;
  5. transfer met validatie, meerdere bestanden en wachtwoord;
  6. publieke pagina: wachtwoord vereist, download levert het juiste bestand;
  7. downloadlog en melding aan de afzender;
  8. een medewerker ziet andermans transfers niet;
  9. intrekken;
  10. onbekende link;
  11. opruimtaak alleen met geheim;
  12. geen JavaScript-fouten.
- **Handmatig gecontroleerd** met `TRANSFER_URL` en `CRON_SECRET`:
  - het transferdomein toont alleen `/t/…` (login en klanten geven 404);
  - de opruimtaak weigert een fout geheim;
  - een verlopen transfer verliest zijn bestanden en krijgt status Verlopen.
- **Alle suites slagen,** twee keer achter elkaar op een lege database: auth 15, team 9, klanten 15, taken 13, projecten 13, uren 12, tools 12, rooktest 15. De rooktest controleert nieuwe tools nu op de pagina Tools: wie favorieten heeft, ziet in het menu alleen die favorieten.

## 6. Beperkingen en openstaande punten
1. **Geen "alles downloaden als zip".** Ieder bestand wordt los gedownload: bij grote bestanden kan zippen niet binnen de serverlimieten.
2. **Bestandsopslag bij klanten, projecten en taken** komt in fase 13. Transfers worden nu wel aan klant en project gekoppeld en staan in de historie.
3. **E-mail aan ontvangers** werkt alleen als Resend (`RESEND_API_KEY`) is ingesteld. Anders deel je de link zelf.

## 7. Livegang
1. **Voeg `fase-8-tools` samen met `main`.** De migraties voegen alleen toe.
2. **Maak een R2-bucket** in Cloudflare (bijv. `dlm-transfers`) en een API-token met lees- en schrijfrechten op alleen die bucket.
3. **Stel CORS in op de bucket.** Sta `PUT` en `GET` toe vanaf het Workspace-adres, met header `Content-Type`, zodat de browser rechtstreeks kan uploaden.
4. **Vul in Vercel in** (nooit in de chat):
   - `S3_ENDPOINT` (`https://<account-id>.r2.cloudflarestorage.com`), `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`;
   - `CRON_SECRET` (willekeurig, minimaal 16 tekens).
5. **Optioneel, het eigen transferdomein:**
   - voeg `transfer.deleomedia.nl` als domein toe aan het Vercel-project;
   - zet een CNAME in de DNS;
   - zet `TRANSFER_URL=https://transfer.deleomedia.nl`.
6. **Optioneel:** pas de limieten aan met `TRANSFER_MAX_FILE_GB`, `TRANSFER_MAX_TOTAL_GB`, `TRANSFER_STORAGE_CAP_GB` en `TRANSFER_MAX_DAYS`.

## 8. Aanvulling 8 december 2026 (versie 0.14.2): transfers verwijderen
- **Ingetrokken en verlopen transfers** kun je uit het overzicht verwijderen:
  - per transfer met het prullenbakje in de lijst of de knop Verwijderen in het zijpaneel;
  - of allemaal tegelijk met "Ingetrokken en verlopen verwijderen".
- **Ze gaan naar de prullenbak** en zijn daar te herstellen. Definitief verwijderen volgt de gewone bewaartermijn en wist ook het downloadlog. Het auditlog blijft.
- **Actieve transfers** moet je eerst intrekken, zodat de bestanden zeker uit de opslag zijn.
- **Rechten:** wie `transfers.verwijderen` heeft, verwijdert eigen transfers; met bereik "alles" ook die van anderen.
- **Migratie** `20261208120000_transfer_deleted_at` voegt alleen een kolom toe.
- **Test:** tools.mjs controleert verwijderen, de prullenbak en herstellen (13 controles).
