# Fase 10 – Contracten en klantonboarding

**Masterplan:** v2 §11 (contracten en abonnementen), §20 (klantonboarding), automatiseringsregels (geen dubbele projecten, taken of facturatieverzoeken; elke automatische actie wordt gelogd), §36 fase 10.
**Status:** gebouwd en getest op branch `fase-10-contracten`; wacht op akkoord voor livegang.

**Opleverdoel:** nieuwe klanten gaan gestructureerd van sales naar uitvoering.

## 1. Inventarisatie
- **Contracten** stond in het menu als gepland onderdeel. Rechten `contracten.*` bestonden al sinds fase 2, met een bereik.
- **Klantonboarding** bestond niet. Het rechtenonderdeel `onboarding` ontbrak.
- **Al aanwezig en hergebruikt:**
  - geaccepteerde offertes met bevroren versies (fase 9);
  - de dienstenbibliotheek (fase 9);
  - facturatieverzoeken en urensoort "Contract" (fase 7);
  - taken en meldingen (fase 5);
  - bestandsopslag S3/R2 (fase 8).
- **Een project vanuit een offerte** kon in fase 9 twee keer worden aangemaakt. Dat is nu opgelost (zie §3).

## 2. Gebouwd

### Contractbeheer (`/sales/contracten`, masterplan §11)
- **Per contract:**
  - klant, omschrijving en verantwoordelijke;
  - startdatum, einddatum (leeg = onbepaalde tijd) en opzegtermijn in maanden;
  - stilzwijgende verlenging met een verlengingsperiode (standaard 12 maanden);
  - **afgenomen diensten:** uit de dienstenbibliotheek of vrije regels, met aantal, eenheid, prijs, korting, btw en frequentie (eenmalig, per maand, per kwartaal, per jaar);
  - **inbegrepen uren** per maand en inbegrepen werkzaamheden;
  - **meerwerktarief** per uur (excl. btw);
  - **deliverables** met aantallen, bijv. 12 posts per maand;
  - **terugkerend werk** (zie hieronder);
  - facturatiedag in de maand, en of facturatieverzoeken automatisch ontstaan;
  - interne notities en **ondertekende documenten** (upload naar S3/R2; download alleen met leesrecht).
- **Statussen:** Concept, Lopend, Opgezegd, Beëindigd. Een contract start pas als je het op Lopend zet, en alleen met minstens één dienst.
- **Opzeggen:**
  - vraagt de datum, wie opzegt (klant of De Leo Media) en een optionele reden;
  - de einddatum volgt uit de opzegtermijn:
    - onbepaalde tijd: opzegdatum + opzegtermijn;
    - stilzwijgende verlenging: de eerste einddatum waarvoor de opzegtermijn nog haalbaar is;
    - geen verlenging: de einddatum;
  - de pagina laat vooraf zien tot wanneer het contract loopt;
  - een opzegging kan worden ingetrokken.
- **Verlengen** (met de verlengingsperiode) en **Beëindigen** kunnen ook handmatig.
- **Contractpagina:**
  - tegels: terugkerend per maand, looptijd, uren deze maand, facturatie;
  - een signaal als de opzeg- of einddatum nadert;
  - **urengebruik** van de laatste 6 maanden: gebruikt, inbegrepen, meerwerk in uren en euro;
  - facturatieverzoeken en gekoppelde onboarding;
  - log van **automatische acties** en een volledige historie.
- **Overzicht:**
  - tegels: lopende contracten, terugkerend per maand, per jaar, actie nodig;
  - tabbladen: Lopend, Actie nodig, Concept, Beëindigd, Alle.

### Automatisch: terugkerend werk, facturatieverzoeken en signalen
- **Wanneer:** dagelijks via `/api/cron/daily`, bij het starten, en met de knop "Nu bijwerken".
- **Terugkerend werk:**
  - een taak per periode (maand, kwartaal of jaar, gerekend vanaf de startmaand), met een deadline op een vaste dag;
  - toegewezen aan de gekozen collega, anders aan de verantwoordelijke van het contract;
  - de toegewezen collega krijgt een melding.
- **Facturatieverzoek:**
  - vanaf de facturatiedag één verzoek per maand, met regels voor alle termijnen die in die maand vallen;
  - het verzoek staat bij de facturatieverzoeken (Losse uren) met een link naar het contract.
- **Verlengingssignaal:**
  - binnen de signaleringstermijn (standaard 60 dagen, instelbaar) vóór de uiterste opzegdatum of de einddatum;
  - maakt een taak met hoge prioriteit voor de verantwoordelijke, plus een melding (ook per e-mail als die is ingesteld).
- **Einde:**
  - een opgezegd contract wordt op de einddatum beëindigd;
  - een contract met stilzwijgende verlenging wordt op de einddatum automatisch verlengd.
- **Nooit dubbel:** elke actie heeft een unieke sleutel (contract, soort, onderdeel, periode) in `contract_runs`. Opnieuw uitvoeren maakt niets dubbel, en elke uitvoering is zichtbaar in het log.

### Klantonboarding (`/klanten/onboarding`, masterplan §20)
- **Templates** (`/klanten/onboarding/templates`, voor beheerders):
  - vier standaardtemplates, opgebouwd uit de onderdelen van §20: Basis, Website, SEO en Google, Social media en advertising (18 onderdelen);
  - per onderdeel: titel, categorie, soort (informatie, bestanden, toegang, intakevraag), instructie, link, verplicht, en of het het project blokkeert;
  - instructies voor toegang gebruiken `{email}`; dat wordt het algemene e-mailadres uit de bedrijfsgegevens;
  - **we vragen nooit om wachtwoorden;** de instructies vragen om toegang voor ons account;
  - een template koppel je aan een dienst (Sales → Diensten → Onboardingtemplate).
- **Onboarding starten:**
  - kies een klant, templates (onderdelen worden samengevoegd, dubbele één keer), en optioneel een contract, een project, een deadline en een welkomsttekst;
  - daarna kun je onderdelen toevoegen, bewerken of verwijderen, of een extra template toevoegen.
- **Statussen per onderdeel:**
  - aangevraagd, aangeleverd, gecontroleerd, afgekeurd (met een toelichting voor de klant), niet nodig;
  - het traject is automatisch **afgerond** als alle verplichte onderdelen gecontroleerd of niet nodig zijn;
  - het traject gaat weer open als er iets verandert.
- **Intakepagina voor de klant** (`/i/<code>`):
  - zonder account, in de huisstijl en geschikt voor telefoon;
  - per onderdeel: instructie, link, antwoordveld en bestandsupload (max. 50 MB per bestand, 25 per onderdeel);
  - een antwoord dat op een wachtwoord lijkt ("wachtwoord: …") wordt geweigerd, met uitleg;
  - na aanleveren ziet de klant "wordt gecontroleerd"; bij afkeuren ziet hij wat er nog nodig is;
  - de verantwoordelijke krijgt een melding bij aanleveren (één per traject per dag);
  - een nieuwe link maken maakt de oude direct ongeldig; bij annuleren werkt de link niet meer.
- **Blokkades:**
  - onderdelen die "het project blokkeren" en nog niet gecontroleerd zijn, staan als melding op de onboarding;
  - ze staan ook op de projectpagina ("Wacht op klantinformatie: …").
- **Overzicht:** lopende trajecten met voortgang, te controleren en blokkerende onderdelen.

### Overdracht naar uitvoering (vanuit een geaccepteerde offerte)
- **De knop "Overdragen naar uitvoering"** vervangt "Project aanmaken". Hij maakt in één keer:
  - een **contract** (concept), als de offerte terugkerende diensten heeft: regels uit de geaccepteerde versie, 12 maanden met stilzwijgende verlenging;
  - een **project**, zoals in fase 9 (projecttemplate, urenbudget, briefing);
  - een **onboarding** met het template Basis plus de templates van de afgenomen diensten, gekoppeld aan het contract en het project.
- **Alles is idempotent:** nogmaals overdragen maakt niets dubbel en vult alleen aan wat nog ontbreekt. Het resultaat staat in de offertehistorie.
- **Rechten:** wat je niet mag aanmaken (contracten, projecten of onboarding), wordt overgeslagen.

### Elders in de Workspace
- **Klantkaart:** tabbladen Contracten en Onboarding, met de knoppen "Contract toevoegen" en "Onboarding starten".
- **Instellingen → Offertes en contracten:** signaleringstermijn (dagen) en de standaard welkomsttekst voor de intake.
- **+ Nieuw:** Nieuw contract.
- **Ctrl+K:** vindt contracten (ook op C-nummer).
- **Prullenbak:** contracten (alleen concept of beëindigd) en onboardings zijn te herstellen.
- **Menu:**
  - Sales → Contracten werkt;
  - Klanten → Onboarding is nieuw.
- **Dagelijkse taak:** `/api/cron/daily` werkt nu ook de contracten bij.

### Rechten
- **Nieuw onderdeel** "Klantonboarding" (`onboarding.bekijken/aanmaken/bewerken/verwijderen`, met bereik).
- **Toegevoegd** (alleen toevoegingen, niets ingetrokken):
  - Admin: alle onboarding- en contractrechten;
  - Medewerker: onboarding bekijken en bewerken, bereik toegewezen;
  - Projectleider: onboarding bekijken, bereik toegewezen.
- **Bereik van onboarding:**
  - eigen trajecten;
  - trajecten van klanten binnen je klantbereik;
  - trajecten van projecten binnen je projectbereik.
- **Bereik van contracten:** eigen contracten, of contracten van klanten binnen je klantbereik.
- **Medewerkers** zien geen contracten of contractbedragen.
- **Templates** beheren vereist `instellingen.bewerken`.
- **Server-side:** pagina's, documenten en aangeleverde bestanden zonder recht geven 404.

## 3. Gevonden en opgelost
- **Schakelaar in de designcomponenten:** het bolletje schoof buiten de schakelaar. De oorzaak was een ontbrekende beginpositie in de knop. Opgelost voor alle schakelaars (o.a. meldingsvoorkeuren en rollen).
- **Dubbele projecten vanuit een offerte:** een project onthoudt nu uit welke offerte het komt. Nogmaals aanmaken geeft het bestaande project terug.
- **Terugkerend werk zonder uitvoerder** kreeg niemand toegewezen. Het gaat nu, zoals op het scherm staat, naar de verantwoordelijke van het contract.
- **Twee knoppen met dezelfde naam:**
  - "Starten" botste met de timerknop; de knop heet nu "Contract starten";
  - "Annuleren" in de bevestiging heet nu "Onboarding annuleren".
- **Een beëindigd contract** toonde nog (uitgeschakelde) verwijderknoppen in de editor. Die zijn nu verborgen.

## 4. Database
- **Migratie `contracten_onboarding`:**
  - nieuwe tabellen:
    - `contracts`, `contract_lines`, `contract_deliverables`, `contract_recurring_tasks`, `contract_runs`, `contract_events`;
    - `stored_files`, `invoice_request_lines`;
    - `onboarding_templates`, `onboarding_template_items`, `onboardings`, `onboarding_items`, `onboarding_events`;
  - koppelingen: diensten krijgen een onboardingtemplate, facturatieverzoeken een contract;
  - bedrijfsinstellingen krijgen een signaleringstermijn en een welkomsttekst;
  - nieuwe rechten voor de bestaande rollen (`ON CONFLICT DO NOTHING`).
- **Migratie `project_quote`:** projecten krijgen een optionele koppeling met de offerte waaruit ze komen.
- **Alleen toevoegingen;** er wordt niets verwijderd of gewijzigd.
- **Seed:** de standaard onboardingtemplates worden alleen neergezet als er nog geen templates zijn.

## 5. Tests
- **`npm test`:** 75 unit-tests geslaagd, waarvan 15 nieuw.
  - Contracten:
    - maanden optellen (einde van de maand);
    - periodes;
    - opzegdeadline;
    - einde na opzegging (onbepaalde tijd, met en zonder verlenging, andere verlengingsperiode);
    - looptijd per maand;
    - termijnen per frequentie;
    - signalen;
    - urengebruik en meerwerk.
  - Onboarding:
    - standaardtemplates (18 onderdelen, https-links, geen wachtwoordverzoek);
    - samenvoegen;
    - voortgang;
    - blokkades;
    - e-mailadres invullen;
    - wachtwoordherkenning.
- **`tests/e2e/contracten.mjs`** (nieuw): 16/16.
  1. Klant aanmaken.
  2. Contract met validatie (einddatum vóór start geweigerd).
  3. Starten zonder diensten geweigerd; diensten (maand + eenmalig), deliverable en terugkerend werk.
  4. Starten maakt een taak, een facturatieverzoek (€ 400) en een signaal; opnieuw bijwerken maakt niets dubbel.
  5. Taak en facturatieverzoek zichtbaar.
  6. Document uploaden en downloaden.
  7. Opzeggen en intrekken.
  8. Signaal in het overzicht en contract op de klantkaart.
  9. Onboarding met twee templates en blokkade.
  10. Klant levert aan op een telefoonscherm (wachtwoord geweigerd, tekst en bestand).
  11. Controleren, downloaden en afkeuren; de klant ziet de afkeuring; melding voor de verantwoordelijke.
  12. Losse onderdelen; dubbele templateonderdelen overgeslagen; klantkaart.
  13. Annuleren maakt de link ongeldig; heropenen herstelt hem.
  14. Templates en signaleringstermijn met validatie.
  15. Rechten: een medewerker opent geen contract, document of andermans onboarding (404).
  16. Beëindigen en naar de prullenbak, zonder JavaScript-fouten.
- **`tests/e2e/sales.mjs`** aangepast: overdracht maakt project en onboarding, en nogmaals overdragen maakt niets dubbel.
- **Alle suites slagen, twee keer achter elkaar op een lege database:** auth 15, team 9, klanten 15, taken 13, projecten 13, uren 12, tools 12, sales 16, contracten 16, rooktest 15.
- **`npm run build`, `tsc` en `eslint`:** zonder fouten.

## 6. Beperkingen en openstaande punten
1. **Inbegrepen uren** tellen alle contracturen van de klant (urensoort Contract en losse uren "binnen contract"). Heeft een klant meerdere contracten met inbegrepen uren, dan tellen die uren bij elk contract mee.
2. **Geen inhaalslag:** de automatische acties maken alleen iets voor de huidige maand. Een gemiste maand (bijv. een contract dat met terugwerkende kracht start) wordt niet alsnog aangemaakt. Dat voorkomt onverwachte stapels taken en verzoeken.
3. **Facturatieverzoeken** worden alleen voorbereid. Echte facturen, betalingen en de koppeling met de boekhouding volgen in fase 15. Meerwerk boven de inbegrepen uren staat op de contractpagina maar komt niet automatisch op een verzoek.
4. **Contractdocumenten** worden geüpload, niet gegenereerd of digitaal ondertekend. Een PDF-contract en e-handtekening vragen om een tekst of dienst die er nog niet is.
5. **Uploads op de intakepagina** werken met S3/R2. In de lokale ontwikkelopslag werken ze alleen zonder de toegangspoort (basic auth).
6. **De intakelink** is geheim maar verloopt niet vanzelf. Je kunt hem op elk moment vervangen of de onboarding annuleren.
7. **Definitief verwijderen** uit de prullenbak markeert de bestanden als verwijderd, maar verwijdert ze nog niet uit de opslag.
8. **De klant krijgt geen automatische e-mail** met de intakelink of herinneringen. Je deelt de link zelf. Automatische klantmails volgen met het klantportaal (fase 14).
9. **Templates aanpassen** verandert lopende onboardings niet; die hebben een eigen kopie van de onderdelen.

## 7. Livegang (na akkoord)
- Samenvoegen naar `main`; Vercel draait beide migraties automatisch.
- **Geen nieuwe geheimen nodig.**
  - `CRON_SECRET` bestond al.
  - Voor uploads (contractdocumenten en intake) moet de S3/R2-opslag uit fase 8 zijn ingesteld.
- **Daarna (optioneel):**
  - controleer de templates en koppel ze aan de diensten;
  - vul de welkomsttekst en de signaleringstermijn in bij Instellingen → Offertes en contracten.
