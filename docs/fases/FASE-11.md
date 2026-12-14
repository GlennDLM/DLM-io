# Fase 11 – Rapportagebouwer

**Masterplan:** v2 §18 (rapportages: §18.1–18.10), §36 fase 11.
**Status:** gebouwd en getest (10 december 2026), wacht op akkoord voor livegang.

**Opleverdoel:** professionele klantrapportages maken, laten controleren en veilig delen, zonder verzonnen cijfers.

## 1. Inventarisatie
- **Rapportages** stond in het menu als gepland onderdeel. De rechten `rapportages.*` bestonden sinds fase 2 (met bereik), inclusief `goedkeuren` en `publiceren`.
- **Al aanwezig en hergebruikt:**
  - taken en uren (fase 5 en 7) als bron voor "uitgevoerde werkzaamheden";
  - meldingen en e-mail (fase 5);
  - bestandsopslag S3/R2 (fase 8) voor afbeeldingen;
  - PDF-opmaak met pdf-lib (fase 9);
  - het patroon van publieke links zonder account (`/o/` offertes, `/i/` intake).
- **Een klantlogo** bestond nog niet (alleen een databaseveld). Dat is nu te uploaden.

## 2. Gebouwd

### Overzicht (`/rapportages`)
- Tellers: in bewerking, wacht op input, ter controle, te laat en "mijn input nodig".
- Tabbladen per status (actueel, in bewerking, wacht op input, ter controle, goedgekeurd, gedeeld, archief, alle).
- Zoeken op titel, nummer (R-0001) of klant; filters op type, klant, jaar en "mijn rapportages".

### Nieuwe rapportage (`/rapportages/nieuw`)
- Klant, optioneel project van die klant, sjabloon (bepaalt het type), periode, verantwoordelijke, controleur en deadline.
- Snelknoppen: vorige maand, vorig kwartaal, vorig jaar. De titel wordt voorgesteld en is aan te passen.

### Bouwer (`/rapportages/<id>`)
- **Blokken:**
  - voorblad;
  - tussenkop, tekst en opsomming;
  - kerncijfers met deze periode, vorige periode, doel en eenheid (aantal, %, €, minuten, seconden);
  - lijn- en staafgrafiek (max. 3 reeksen);
  - tabel;
  - doelstelling met voortgangsbalk;
  - afbeelding of screenshot (PNG/JPG, max. 8 MB);
  - uitgevoerde werkzaamheden.
- Blokken toevoegen, verplaatsen, verbergen en verwijderen. Live voorbeeld ernaast; klikken in het voorbeeld springt naar het blok.
- **Automatisch opslaan** 0,8 seconde na de laatste wijziging, met "Opgeslagen"-indicator.
- **Geen verzonnen gegevens:** een leeg veld blijft leeg en wordt getoond als "Geen gegevens", nooit als 0. Verschillen worden alleen berekend als beide waarden bekend zijn.
- **Bron per blok**, bijv. "Google Analytics (handmatig ingevoerd)". Staat onder het blok in het voorbeeld, de publieke pagina en de PDF.
- **CSV-import** voor grafieken en tabellen; getallen in Nederlandse of Engelse notatie.
- **Uit de Workspace ophalen:**
  - werkzaamheden: afgeronde taken en geboekte uren per soort werk voor deze klant in de periode;
  - kerncijfers: uren besteed en taken afgerond, met de vorige periode, en projectvoortgang;
  - doelstelling: projectvoortgang.
  Steeds met bron, periode en ophaalmoment.
- **Input vragen** per blok aan een collega: die krijgt een melding (en e-mail) en ziet de rapportage.
- Tabbladen Gegevens, Delen en Historie (logboek en goedgekeurde versies).

### Goedkeuren, delen en PDF (§18.8)
- **Goedkeuren** legt de inhoud vast als versie. Daarna is de bouwer alleen-lezen. **Heropenen** kan; eerder gedeelde versies blijven ongewijzigd.
- **Delen met klant:** beveiligde link `/r/<code>` naar de laatst goedgekeurde versie. Geldig 30, 90 of 365 dagen of zonder vervaldatum; optioneel per e-mail (als e-mail is ingesteld).
- **Intrekken** kan altijd. De klant ziet dan een nette melding; de PDF geeft geen inhoud meer.
- Weergaven en PDF-downloads worden geteld. Als een medewerker met een sessie kijkt, telt dat niet mee.
- **PDF** in de huisstijl: frambozenrood voorblad met DLM-logo en klantlogo, kerncijfers, grafieken, tabellen, afbeeldingen, bronnen en paginanummers. Intern is er een concept-PDF met watermerk.
- De publieke pagina werkt op mobiel en toont geen interne kenmerken (input nodig, toegewezen collega's).

### Sjablonen (`/rapportages/sjablonen`, §18.3)
- Zes standaardsjablonen:
  - maandrapportage online marketing;
  - SEO;
  - advertising;
  - websiteonderhoud;
  - project;
  - vrije rapportage.
- Eigen sjablonen maken en bewerken met dezelfde bouwer (zonder cijfers en afbeeldingen). Actief/inactief.
- **Opslaan als sjabloon** vanuit een rapportage: de opbouw gaat mee, ingevulde cijfers, teksten en afbeeldingen niet.
- Verwijderen kan niet zolang een planning het sjabloon gebruikt.

### Planning (`/rapportages/planning`, §18.10)
- Per maand: rapportages met een deadline in die maand, hun status, wat ontbreekt en op wie wordt gewacht.
- Rapportages die nog aangemaakt moeten worden.
- **Terugkerende rapportages:** klant, sjabloon, frequentie (maand/kwartaal/jaar), eerste periode, deadline (dagen na de periode), verantwoordelijke en controleur.
- De dagelijkse taak zet de rapportage voor de **laatst afgelopen periode** klaar. Dat gebeurt nooit dubbel (unieke sleutel planning + periode) en zonder inhaalslag voor oudere periodes. "Nu aanmaken" doet hetzelfde direct.

### Gedeeld (`/rapportages/gedeeld`)
- Alle deellinks met ontvangers, wie en wanneer, vervaldatum, weergaven, downloads en status. Kopiëren en intrekken.

### Elders in de Workspace
- **Klantkaart:**
  - tabblad Rapportages (archief, ook gedeeld en gearchiveerd);
  - logo uploaden onder Bedrijfsgegevens (wordt PNG, max. 512 px breed).
- **+ Nieuw** → Nieuwe rapportage.
- **Prullenbak:** verwijderde rapportages herstellen of definitief verwijderen. Bij verwijderen werken deellinks direct niet meer.
- **Meldingssoorten:** input gevraagd, ter controle en statuswijziging (in te stellen via Mijn account).

## 3. Rechten
- Alles wordt op de server gecontroleerd, met bereik.
- **Medewerker** (bekijken en bewerken, bereik toegewezen) ziet alleen rapportages:
  - waarvan hij verantwoordelijke, controleur of maker is;
  - of waar input van hem gevraagd is.
- **Teamlead:** bekijken, bewerken en goedkeuren binnen het team.
- **Admin:** alles.
- **Delen en intrekken** vereist `rapportages.publiceren`; **goedkeuren** `rapportages.goedkeuren`; **sjablonen** `instellingen.bewerken`.
- De standaardrollen zijn niet gewijzigd. Wil je dat medewerkers zelf rapportages aanmaken of delen, geef dan via **Instellingen → Rollen** `rapportages.aanmaken` en/of `rapportages.publiceren`.
- Afbeeldingen zijn alleen via korte ondertekende links te zien (na een rechtencontrole of met een geldige deellink).
- Het klantlogo is alleen zichtbaar voor ingelogde medewerkers binnen het klantbereik, of bij een geldige deellink.

## 4. Database
- Migratie `20261210090000_reports` (alleen toevoegen):
  - `report_templates`, `reports`, `report_events`, `report_versions`, `report_shares`, `report_schedules`;
  - enums voor status en frequentie;
  - kolom `report_id` op `stored_files`.
- Seed maakt de zes standaardsjablonen aan als er nog geen sjablonen zijn.

## 5. Bewust nog niet gebouwd
- **AI-ondersteuning** (§18.5: samenvatting en conclusies voorstellen).
- **Automatische koppelingen** met Google Analytics, Search Console, Meta en Google Ads. Cijfers uit die bronnen voer je handmatig of via CSV in, met de bron erbij.
- **Managementrapportages** (fase 15).

## 6. Tests
- **Unittests** (`tests/reports.test.ts`):
  - getalnotatie, "Geen gegevens" en verschillen;
  - periodes;
  - CSV naar grafiek;
  - ontbrekende input;
  - sjablonen geldig en sjabloon bewaren zonder inhoud;
  - vergrendeling na goedkeuren.
- **E2E** (`tests/e2e/rapportages.mjs`, 17 stappen):
  1. nieuwe rapportage vanuit een sjabloon via + Nieuw;
  2. tekst en kerncijfers met automatisch opslaan en live voorbeeld;
  3. CSV-import en bron;
  4. werkzaamheden uit de Workspace;
  5. input vragen en status wijzigen;
  6. concept-PDF;
  7. goedkeuren;
  8. delen;
  9. publieke pagina op mobiel zonder inloggen, met PDF;
  10. heropenen zonder dat de gedeelde versie verandert;
  11. weergaven tellen en intrekken;
  12. opslaan als sjabloon;
  13. planning zonder dubbele rapportages;
  14. klantkaart;
  15. rechten voor medewerkers (404/403 buiten bereik);
  16. prullenbak.
- **Rooktest:** het menu heeft nu 10 vaste onderdelen.
- Volledige reeks groen: auth, team, klanten, taken, projecten, uren, tools, sales, contracten, rapportages en rooktest. Daarnaast 84 unittests.

## 7. Na livegang controleren
- Upload een klantlogo en maak een rapportage. Keur hem goed en deel hem.
- Open de link op je telefoon en download de PDF.
- Controleer dat afbeeldingen in de PDF staan; daarvoor moet S3/R2 zijn ingesteld.
