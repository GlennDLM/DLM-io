# Fase 5 – Takenmanagement en communicatie

**Masterplan:** v2 §13 (takenmanagement), §23 (communicatie en notificaties), §36 fase 5.
**Status:** goedgekeurd en live (3 december 2026).

## 1. Inventarisatie
- **Rechten:** de takenrechten (`taken.bekijken`, `.aanmaken`, `.bewerken`, `.verwijderen`, `.herstellen`, `.exporteren`, `.toewijzen`, `.goedkeuren`) stonden al in de rollen.
- **Bel:** het meldingenpictogram toonde een eerlijke lege toestand ("vanaf fase 5").
- **Menu:** "Mijn werk" stond gepland.

## 2. Gebouwd

### Mijn werk (`/mijn-werk`)
- **Tellers:** open taken, te laat, vandaag, en afgerond in de afgelopen 7 dagen.
- **Eigen open taken per deadline:** te laat, vandaag, komende 7 dagen, later en zonder deadline. Met **snel toevoegen** (alleen een titel).
- **"Ter controle bij jou":** taken die je hebt uitgezet en die nu klaarstaan om te bekijken.
- **Recente meldingen.**

### Takenlijst en kanbanbord (`/taken`)
- **Weergaven:**
  - mijn taken;
  - betrokken / uitgezet;
  - alle taken (binnen je bereik);
  - **zonder verantwoordelijke** (voor wie ruimer dan "toegewezen" mag kijken);
  - **terugkerend**.
- **Filters:** status (standaard alleen open), prioriteit, soort werk, verantwoordelijke en klant, plus zoeken op titel, omschrijving, klant of taaknummer (`T-0012`). De filters staan in de URL.
- **Kanbanbord:** kolommen per status. Een kaart sleep je naar een andere kolom of naar een plek tussen andere kaarten; status en volgorde worden opgeslagen.
  - Op mobiel en met het toetsenbord gebruik je de statuskeuze op de kaart.
  - Afgeronde taken blijven 14 dagen zichtbaar.
  - Het bord scrolt horizontaal binnen zijn eigen vak.

### Taak (`/taken/[id]`)
- **Velden (masterplan §13):**
  - titel, omschrijving, klant, verantwoordelijke en betrokken medewerkers;
  - prioriteit (laag / normaal / hoog / urgent), deadline en geschatte tijd;
  - **soort werk:** intern, klantwerk, contractwerk of los te factureren;
  - herhaling.
- **Tien standaardstatussen:** Nieuw, Te doen, Ingepland, Mee bezig, Wacht op collega, Wacht op klant, Ter controle, Goedgekeurd, Afgerond en Geannuleerd.
- **Subtaken:** met een eigen verantwoordelijke, status en deadline (één niveau diep). Op de bovenliggende taak zie je de voortgang.
- **Checklist:** punten toevoegen, afvinken (direct zichtbaar) en verwijderen, met een voortgangsbalk.
- **Reacties met @vermeldingen.** Typ `@` voor een keuzelijst met collega's (pijltjes en Enter werken).
  - Wie je noemt, krijgt een melding en wordt automatisch **betrokkene**, zodat diegene de taak kan openen.
  - Reacties zijn **intern** en nooit zichtbaar voor klanten (masterplan §23).
- **Betrokkenen:** zij krijgen meldingen bij reacties, "ter controle" en afronding.
- **Taaklogboek:** aanmaken, status, verantwoordelijke, prioriteit, deadline, wijzigingen, subtaken, herhaling, en verwijderen of herstellen. Daarnaast schrijft iedere wijziging naar het auditlog.
- **Oppakken:** een taak zonder verantwoordelijke kun je met één klik zelf oppakken.

### Toewijzen en goedkeuren (masterplan §13 en §4)
- **Toewijzen aan een ander** (of aan niemand) vereist `taken.toewijzen`. Zonder dat recht word je zelf verantwoordelijke; een taak zonder verantwoordelijke oppakken mag altijd.
- **"Goedgekeurd"** vereist `taken.goedkeuren`. Een medewerker zet een taak op "Ter controle"; de optie Goedgekeurd staat voor hem uit en wordt ook aan de serverkant geweigerd.
- **Bereik:**

| Bereik | Welke taken |
|---|---|
| Alles | alle taken |
| Vakgebied | toegewezen + taken van collega's met een gedeeld vakgebied |
| Team | toegewezen + taken van afdelingsgenoten |
| Toegewezen | verantwoordelijke, aanmaker of betrokkene (ook van de bovenliggende taak) |
| Eigen | verantwoordelijke of aanmaker |

- **Overal toegepast:** het bereik geldt voor lijsten, bord, taakpagina (daarbuiten een 404; ook de paginatitel lekt niets), zoekfunctie, klantkaart en iedere serveractie.
- **Klant koppelen** kan alleen aan klanten binnen je klantbereik.

### Terugkerende taken
- **Herhaling:** iedere week, maand, kwartaal of jaar.
- **Bij het afronden wordt eenmalig de volgende taak aangemaakt.** Die krijgt de nieuwe deadline (31 januari wordt 28 februari), dezelfde verantwoordelijke en betrokkenen, en de checklist opnieuw open.
- **Er is bewust geen achtergrondtaak nodig.** Opnieuw openen en afronden maakt geen tweede kopie.

### Meldingen
- **Bel bovenin:** teller van ongelezen meldingen en de laatste meldingen. Hij ververst bij het openen, bij het navigeren en elke minuut. Een melding openen markeert die als gelezen.
- **Pagina `/meldingen`:** alles of alleen ongelezen, en "alles gelezen".
- **Wanneer je een melding krijgt** (masterplan §23), nooit voor je eigen handelingen:

| Soort | Wanneer |
|---|---|
| Taak toegewezen | iemand anders maakt jou verantwoordelijke |
| @vermelding | iemand noemt je in een reactie |
| Reactie | nieuwe reactie op een taak waar je verantwoordelijke, aanmaker of betrokkene bent |
| Ter controle | een taak die jij hebt uitgezet of volgt, staat ter controle |
| Afgerond | een collega rondt een taak af die jij hebt uitgezet of volgt |
| Deadline nadert | je eigen taak moet vandaag of morgen af |
| Deadline verlopen | je eigen open taak is te laat |

- **Deadlinemeldingen zonder achtergrondtaak:** ze worden aangemaakt zodra je de Workspace gebruikt, één keer per taak en deadline.
- **Persoonlijke e-mailvoorkeuren** (Mijn account → Meldingen) per soort. Standaard gaan toewijzingen, vermeldingen, ter controle en verlopen deadlines ook per e-mail. E-mail werkt zodra er een e-mailprovider is ingesteld; tot die tijd worden je keuzes alleen bewaard.

### Elders
- **Klantkaart:** tabblad **Taken** met open en afgesloten taken van de klant, snel toevoegen en een nieuwe taak (soort werk: klantwerk).
- **Dashboard:** widget **Mijn taken**.
- **Menu:** "Nieuwe taak" in het "+ Nieuw"-menu.
- **Ctrl+K** vindt taken, op titel of nummer.
- **Prullenbak:** verwijderde taken zijn te herstellen.

## 3. Gevonden en opgelost tijdens het testen
- **Snel toevoegen faalde** met een Engelse foutmelding, omdat het lege omschrijvingsveld ontbrak.
- **Meldingsvoorkeuren zouden verdwijnen** zodra je je thema of kleurindeling wijzigde, omdat het voorkeurenschema onbekende velden wegfilterde. Opgelost, met een unit-test.
- **Afvinken in de checklist** wachtte op de server. Het is nu direct zichtbaar.
- **Collega's met een voorbereid profiel** waren niet te noemen met @. Nu wel; zij zien de melding zodra hun account actief is.
- **Slepen op het bord:** Chrome breekt het slepen af als de kaart verandert tijdens het oppakken. De markering wordt nu een moment later gezet.

## 4. Database
Migratie `taken_en_meldingen` (alleen nieuwe tabellen):
- **`tasks`:** met `number` (T-0001), status, prioriteit, soort, herhaling, `parent_id` (subtaken), volgorde op het bord, `completed_at` en soft delete.
- **`task_watchers`**, **`task_checklist_items`**, **`task_comments`** (met de genoemde collega's) en **`task_events`**.
- **`notifications`:** met een `dedupe_key` tegen dubbele deadlinemeldingen.
- **Enums:** `TaskStatus`, `TaskPriority`, `TaskKind` en `TaskRecurrence`.
- **Gebruikersvoorkeuren:** het JSON-veld krijgt `notifications.email`.

## 5. Tests
- `npm test`: **35 unit-tests geslaagd**. Nieuw zijn tests voor:
  - herhaling (einde van de maand en schrikkeljaar);
  - deadlinegroepen;
  - "vandaag" in Amsterdam rond middernacht;
  - @vermeldingen (langste naam eerst, niet midden in een woord);
  - sorteerwaarden op het bord;
  - behoud van de meldingsvoorkeuren.
- `tests/e2e/taken.mjs` (nieuw): **13/13**:
  1. snel toevoegen;
  2. volledige taak voor een collega;
  3. checklist en subtaak;
  4. @vermelding via de keuzelijst;
  5. status en logboek;
  6. slepen op het bord;
  7. **medewerker:** melding en deadline, Mijn werk, geen goedkeurrecht, geen inzage in andermans taak (404 en zoeken), en afronden dat de volgende herhaling aanmaakt;
  8. melding van de afronding, en de herhaling met nieuwe deadline;
  9. klantkaart;
  10. Ctrl+K en filter;
  11. prullenbak;
  12. e-mailvoorkeuren;
  13. mobiel zonder horizontale scroll.
- `auth.mjs`, `team.mjs`, `klanten.mjs` en `smoke.mjs`: allemaal geslaagd. De rooktest telt nu vijf werkende menu-onderdelen.

## 6. Beperkingen en openstaande punten
1. **Kalenderweergave van taken** (§13) komt met de agenda in fase 7.
2. **Geregistreerde tijd** (§13) komt met de urenregistratie in fase 7. De geschatte tijd is er al.
3. **Bijlagen** komen met bestanden in fase 13.
4. **Projecttaken** komen met projecten in fase 6. Taken zijn daar al op voorbereid.
5. **Afhankelijkheden tussen taken** (§13) staan niet in de lijst van fase 5. Ze kunnen in fase 6, bij projectplanning.
6. **Meldingen bij klantfeedback en rapportages** (§23) komen met die onderdelen.

## 7. Livegang
1. Voeg `fase-5-taken` samen met `main`. De migratie voegt alleen tabellen toe.
2. Medewerkers vinden alles onder **Mijn werk**. Wil je dat iemand anderen taken mag geven, geef die persoon dan het recht "Taken: Toewijzen" (bijvoorbeeld via een aanvullende rol).
