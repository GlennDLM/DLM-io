# Fase 12A – Werkplek Webdesign

**Masterplan:** v2 fase 12 (vakgebied-werkplekken), subfase 12A Webdesign.
**Status:** gebouwd, wacht op goedkeuring voor livegang.

**Opleverdoel:** één plek voor alle websites. Daar volg je een website van briefing en sitemap tot livegang en periodiek onderhoud, zonder klantgegevens dubbel op te slaan.

## 1. Inventarisatie
- **Werkplekken** stond in het menu als gepland onderdeel met tien subonderdelen (12A–12J).
- **Websites bestonden al** op de klantkaart (tabel `client_websites`, alleen url en omschrijving). Die tabel is uitgebreid in plaats van een nieuwe lijst te maken. Bestaande websites krijgen de status Live.
- **Hergebruikt:**
  - klanten en klantbereik (fase 4), taken en meldingen (fase 5), projecten (fase 6);
  - bestandsopslag S3/R2 (fase 8) voor portfolio-afbeeldingen;
  - de dagelijkse cron (fase 10/11);
  - prullenbak en auditlog.

## 2. Gebouwd

### Werkplekken (`/werkplekken`)
- Overzicht met een kaart per vakgebied, in de dienstkleur.
- Webdesign is beschikbaar. De andere werkplekken tonen "Gepland · fase 12B" enzovoort.
- Werkplekken staat nu in het menu voor wie `webdesign.bekijken` heeft.

### Webdesign (`/werkplekken/webdesign`)
- **Tellers:** in aanbouw, ter review, live, onderhoud te laat en onderhoud deze week.
- **In aanbouw:** kaarten met de voortgang volgens de sitemap.
- **Tabel met alle websites.** Filters:
  - actueel / in aanbouw / live / alle;
  - mijn websites;
  - zoeken op domein, omschrijving, klant of label;
  - status, platform en klant.
- **Nieuwe website** via de knop of via **+ Nieuw → Nieuwe website**.

### Website (`/werkplekken/webdesign/<id>`)
- **Overzicht:**
  - status, website, staging, klant, project, platform, verantwoordelijke, live sinds, onderhoud, labels en notities;
  - voortgang en briefingstatus;
  - portfolio-afbeelding uploaden (PNG/JPG/WebP, max. 8 MB);
  - bewerken en verwijderen (naar de prullenbak).
  - Zet je de status op Live, dan wordt "live sinds" vandaag als die leeg was. Het klantlogboek krijgt een regel.
  - De klant van een website is niet te wijzigen.
- **Briefing:**
  - zeven velden: doel, doelgroep, uitstraling, voorbeelden, functionaliteiten, teksten en beeld, overige afspraken;
  - opslaan als concept, of definitief maken (alleen-lezen; zet de status Gepland/Briefing door naar Ontwerp);
  - weer openzetten kan.
- **Sitemap:**
  - pagina's in maximaal drie niveaus, met adres, notitie en wie het oppakt;
  - status per pagina: te doen, content, ontwerp, bouwen, review, klaar;
  - de voortgang is gewogen naar status; zonder pagina's is er geen voortgang (geen verzonnen percentage);
  - volgorde wijzigen, bewerken, verwijderen (subpagina's gaan mee);
  - **lijst plakken:** één pagina per regel, inspringen met spaties, tabs of streepjes.
  - Maximaal 300 pagina's per website.
- **Onderhoud:**
  - beurt vastleggen met datum (standaard vandaag, niet in de toekomst), checklist met opmerking per punt en toelichting;
  - de volgende beurt schuift op met de frequentie (maand/kwartaal/jaar, afgekapt op het einde van de maand) en alleen vooruit;
  - historie per beurt met het aantal afgevinkte punten.
- **Historie:** alle wijzigingen aan de website.

### Onderhoud (`/werkplekken/webdesign/onderhoud`)
- Alle websites met periodiek onderhoud, op volgorde van de volgende beurt; te laat in rood, deze week in oranje.
- **Checklist beheren** (met `instellingen.bewerken`): punten toevoegen, verplaatsen en verwijderen. Nieuwe beurten gebruiken de aangepaste lijst; oude beurten blijven zoals ze waren.
- **Automatische taak:** de dagelijkse cron maakt een week voor de volgende beurt een taak "Onderhoud <domein>" voor wie het onderhoud doet (of de verantwoordelijke). Per geplande datum maar één taak, ook als de cron vaker draait.

### Portfolio (`/werkplekken/webdesign/portfolio`)
- Websites met "Tonen in het portfolio", met schermafbeelding, korte tekst, labels en link.

### Elders in de Workspace
- **Klantkaart → Bedrijfsgegevens → Overige websites:**
  - status (als die niet Live is);
  - link "Werkplek" naar de website;
  - verwijderen gaat nu naar de prullenbak.
- **Prullenbak:** websites herstellen of definitief verwijderen. Briefing, sitemap en onderhoudshistorie blijven bewaard.
- **Melding** "Je bent verantwoordelijk gemaakt voor een website of sitemappagina" (standaard zonder e-mail).

## 3. Rechten
Nieuwe module `webdesign` met de acties bekijken, aanmaken, bewerken, verwijderen en herstellen, met bereik:

| Rol | Rechten | Bereik |
|---|---|---|
| Beheerder | alles | alles |
| Teamlead | bekijken, aanmaken, bewerken | team |
| Projectleider | bekijken | toegewezen |
| Medewerker | bekijken, aanmaken, bewerken | vakgebied |

- "Eigen" websites zijn websites waarvan je verantwoordelijke, maker of onderhouder bent, waar je een sitemappagina hebt, of waarvan je projectleider of projectlid bent.
- Bij team, vakgebied en toegewezen komen daar de websites van klanten binnen je klantbereik bij. Bij vakgebied ook websites waarvan de verantwoordelijke een vakgebied met je deelt.
- Alles wordt op de server gecontroleerd. Een website buiten je bereik geeft 404.
- **Wachtwoorden en inloggegevens worden nergens opgeslagen.** Het notitieveld zegt dat ook; gebruik de wachtwoordmanager.

## 4. Database
- **Migratie `20261214090000_webdesign`** (alleen toevoegen):
  - kolommen op `client_websites`: status, platform, staging, project, verantwoordelijke, aanmaker, live sinds, notities, onderhoud (frequentie, onderhouder, volgende beurt, taakclaim), portfolio (aan/uit, tekst, afbeelding), labels, `updated_at`, `deleted_at`;
  - nieuwe tabellen `website_briefings`, `website_pages`, `maintenance_templates`, `maintenance_runs`, `website_events`;
  - kolom `website_id` op `stored_files`;
  - enums voor website-, pagina- en onderhoudsstatus;
  - rechten voor de bestaande rollen (`ON CONFLICT DO NOTHING`).
- Bestaande websites krijgen status Live en geen onderhoud.
- De seed maakt de checklist "Standaard onderhoud" (8 punten) als die er nog niet is.

## 5. Bewust nog niet gebouwd
- **Hosting, domeinen, SSL, licenties en kosten:** fase 12B.
- **SEO-audits en posities:** fase 12C.
- **Uptime-monitoring en automatische schermafbeeldingen:** er is geen externe dienst gekoppeld. Een schermafbeelding upload je zelf.
- **Klantfeedback op staging:** fase 13 (feedback en goedkeuringen). **Supportverzoeken:** fase 14.

## 6. Tests
- **Unittests** (`tests/websites.test.ts`, 5 tests):
  - voortgang uit de sitemap;
  - volgende onderhoudsdatum (einde maand, schrikkeljaar, jaarwisseling);
  - onderhoudsstatus;
  - lijst plakken met inspringing en streepjes;
  - domein uit een url.
- **E2E** (`tests/e2e/webdesign.mjs`, 12 stappen):
  1. werkplekkenoverzicht;
  2. nieuwe website via + Nieuw met validatie;
  3. briefing definitief maken (status naar Ontwerp);
  4. sitemap: plakken, toevoegen, status en voortgang, volgorde, verwijderen met subpagina's;
  5. live zetten en portfolio;
  6. onderhoud vastleggen (volgende beurt over een maand);
  7. filters, portfolio, onderhoudsplanning en checklist aanpassen;
  8. klantkaart;
  9. rechten voor medewerkers (alleen eigen websites, 404 op andere, geen verwijderknop);
  10. prullenbak en herstellen met behoud van de sitemap;
  11. mobiel zonder horizontale scroll.
- **Rooktest:**
  - het menu heeft nu 11 vaste onderdelen (Werkplekken erbij);
  - de controle op een gepland onderdeel gebruikt nu Financiën → Facturatieverzoeken.

## 7. Na livegang controleren
- Open Werkplekken → Webdesign. De bestaande websites van klanten staan er als Live.
- Maak een nieuwe website met onderhoud. Controleer de volgende dag of de taak verschijnt als de volgende beurt binnen een week valt.
- Upload een portfolio-afbeelding; daarvoor moet S3/R2 zijn ingesteld.
