# Fase 6 – Projectmanagement

**Masterplan:** v2 §12 (projectmanagement en templates), §13 (afhankelijkheden), §4 (projectleider, projectbudgetten), §36 fase 6.
**Status:** gebouwd en getest. Wacht op akkoord.

## 1. Inventarisatie
- **Rechten:** `projecten.*` en `projectbudgetten.*` stonden al in de rollen. De aanvullende rol Projectleider is er ook.
- **Taken** bestonden al los (fase 5). Afhankelijkheden waren uitgesteld naar deze fase.

## 2. Gebouwd

### Projecten (`/projecten`)
- **Weergaven:** lopend, mijn projecten (projectleider of teamlid), afgesloten en alle.
- **Filters:** status, klant en projectleider, plus zoeken op naam, klant, type of nummer (`P-0001`).
- **Per project een kaart** met status, huidige fase, voortgangsbalk, vakgebieden in dienstkleur, projectleider en deadline. De deadline staat oranje als ze binnen 7 dagen valt en het werk nog niet voor 90% af is, en rood als ze verlopen is.

### Project (`/projecten/[id]`), masterplan §12.1
- **Gegevens:**
  - naam, klant (of intern), projectnummer, projecttype, projectleider en team met vakgebieden;
  - briefing, start, deadline, prioriteit en status (gepland, lopend, gepauzeerd, opgeleverd, afgesloten of geannuleerd);
  - fases, mijlpalen, opleveringen met feedback en revisies, taken en afhankelijkheden;
  - urenbudget, projectbudget en interne opmerkingen.
- **Tabbladen:**

| Tabblad | Inhoud |
|---|---|
| Overzicht | Briefing, fases (tijdlijn), mijlpalen, voortgang, uren, budget, team en gegevens |
| Taken | Taken per fase, snel toevoegen per fase, afgeronde tonen, "als bord" |
| Opleveringen | Opleveringen met status, feedback, revisies en link |
| Logboek | Alles wat er in het project gebeurde |

- **Fases:**
  - "Afronden" zet de volgende fase automatisch op "huidige fase"; heropenen kan.
  - Fases zijn toe te voegen, te hernoemen (met een gereed-datum), te verplaatsen en te verwijderen. Bij verwijderen blijven de taken bij het project.
- **Mijlpalen:** met datum en optionele fase. Afvinken als behaald; een verlopen datum kleurt rood.
- **Opleveringen** (masterplan §12.1: opleveringen, feedback, revisies):
  - Statusverloop: nog te doen → klaar voor oplevering → opgeleverd → revisie gevraagd of akkoord klant.
  - Een revisie vereist feedback en wordt geteld ("2 revisies").
  - Akkoord en revisie worden gemeld aan de projectleider.
  - Optioneel een link (bijvoorbeeld naar staging).
- **Voortgang:** het aandeel afgeronde taken. Zonder taken telt het aandeel afgeronde fases.
- **Uren:**
  - het urenbudget naast de som van de geschatte taakuren (rood als de schatting over het budget gaat);
  - de geregistreerde uren volgen met fase 7.
- **Projectbudget** (in euro's, exclusief btw) is gevoelig:
  - alleen zichtbaar met `projectbudgetten.bekijken`, en alleen te wijzigen met `projectbudgetten.bewerken`;
  - het veld verschijnt niet in het formulier voor wie het niet mag zien;
  - wijzigingen gaan met het oude en nieuwe bedrag naar het auditlog.

### Projecttemplates (`/projecten/templates`), masterplan §12.2
- **De acht templates uit het masterplan staan klaar,** met hun workflow en een paar standaardtaken: Website, Huisstijl, Fotografie, Content, Advertising, Drone, SEO en Drukwerk. Ze worden eenmalig aangemaakt; daarna beheer je ze zelf.
- **Zelf aanmaken en aanpassen:** naam, type, omschrijving en actief/niet actief. Fases en standaardtaken typ je als eenvoudige tekst: één fase per regel, taken eronder met een streepje.
- **Een nieuw project kopieert de fases en standaardtaken** van de template. Latere wijzigingen aan de template raken lopende projecten niet.
- **Beheer:** alleen voor wie alle projecten mag bewerken (`projecten.bewerken` met bereik "alles").

### Samenwerking tussen vakgebieden
- **Projectteam:** per teamlid vakgebieden in de vaste dienstkleur en/of een vrije rol. Een websiteproject met fotografie en advertising toont zo in één oogopslag wie wat doet.
- **Teamleden zien alle taken van het project** (ook die van anderen), zodat iedereen vanuit hetzelfde project samenwerkt.
- **Een nieuw teamlid of nieuwe projectleider krijgt een melding.**

### Taken in projecten en afhankelijkheden (masterplan §13)
- **Bij een taak** kies je een project en een fase. De klant wordt dan overgenomen van het project.
- **In lijsten** staat het project (met fase) bij de taak, en op de takenlijst kun je op project filteren.
- **Afhankelijkheden:** op de taakpagina vul je bij "Wacht op" een taaknummer in.
  - Je ziet zowel waar de taak op wacht als wat ze tegenhoudt.
  - **Afronden of goedkeuren kan pas als alles waarop de taak wacht af is;** de server weigert het anders.
  - **Kringen worden geweigerd:** A wacht op B en B op A kan niet.
  - Lijsten tonen een label "Wacht op 1".

### Rechten per bereik

| Bereik | Welke projecten |
|---|---|
| Alles | alle projecten |
| Vakgebied | toegewezen + projecten met een teamlid uit een gedeeld vakgebied |
| Team | toegewezen + projecten met een afdelingsgenoot als leider of teamlid |
| Toegewezen | projectleider, teamlid of aanmaker |
| Eigen | projectleider of aanmaker |

- **Toewijzen:** een projectleider kiezen en het team samenstellen vereist `projecten.toewijzen`. Zonder dat recht word je zelf projectleider.
- **Een medewerker (standaardrol) ziet alleen projecten waarin hij zit,** zonder budget en zonder beheerknoppen. Andere projecten geven een 404, ook via de zoekfunctie en de paginatitel.

### Elders
- **Klantkaart:** tabblad **Projecten** met voortgang en status, en "Nieuw project" voor deze klant.
- **Dashboard:** widget **Mijn projecten** met voortgangsbalk en huidige fase.
- **Verder:** "Nieuw project" in het "+ Nieuw"-menu, projecten in Ctrl+K en in de prullenbak. Bij definitief verwijderen blijven de taken bestaan, zonder project.

## 3. Gevonden en opgelost tijdens het testen
- **De naam van de huidige fase** stond in hetzelfde tekstblok als het label "Huidige fase", waardoor die minder goed los te lezen was (ook door schermlezers). De naam staat nu apart.

## 4. Database
Migratie `projectmanagement` (alleen toevoegingen):
- **Nieuwe tabellen:**
  - `projects` (met `number` voor P-0001, budget in centen, urenbudget in minuten en soft delete);
  - `project_members` en `project_member_disciplines`;
  - `project_phases`, `project_milestones` en `project_deliverables`;
  - `project_events`;
  - `project_templates` en `project_template_phases`;
  - `task_dependencies`.
- **`tasks`:** twee nieuwe kolommen, `project_id` en `phase_id`.
- **Enums:** `ProjectStatus`, `PhaseStatus` en `DeliverableStatus`.
- **Seed:** zet de 8 templates alleen klaar als er nog geen enkele template is.

## 5. Tests
- `npm test`: **40 unit-tests geslaagd**. Nieuw zijn tests voor projectnummers, de 8 templates uit het masterplan, de voortgangsberekening, kringdetectie bij afhankelijkheden en de deadlinestatus.
- `tests/e2e/projecten.mjs` (nieuw): **12/12**:
  1. project vanuit template, met validatie van datums, budget en uren;
  2. standaardtaken per fase;
  3. team over vakgebieden;
  4. fase afronden en mijlpaal behalen;
  5. voortgang;
  6. afhankelijkheid blokkeert het afronden en een kring wordt geweigerd;
  7. oplevering met revisie en akkoord;
  8. eigen template;
  9. **medewerker:** melding, eigen project en taken, geen budget, geen beheer, en geen toegang tot een ander project (404 en zoeken);
  10. klantkaart en Ctrl+K;
  11. prullenbak;
  12. mobiel zonder horizontale scroll.
- `auth`, `team`, `klanten`, `taken` en `smoke`: allemaal geslaagd. De rooktest telt nu zes werkende menu-onderdelen.

## 6. Beperkingen en openstaande punten
1. **Geregistreerde uren** komen met de urenregistratie in fase 7. Het urenbudget en de schattingen staan al klaar.
2. **Bestanden bij opleveringen** en **goedkeuren door de klant zelf** volgen in fase 13. Nu is er een link en zet een medewerker de status.
3. **Afhankelijkheden tussen fases of projecten** zitten er niet in. Fases zijn opeenvolgend, en afhankelijkheden lopen tussen taken (ook over projecten heen).
4. **Projectwinstgevendheid** (budget tegenover uren en kosten) komt met financiën in fase 15.

## 7. Livegang
1. Voeg `fase-6-projecten` samen met `main`. De migratie voegt alleen toe en de seed zet de 8 templates klaar.
2. Wil je dat iemand projecten leidt? Geef die persoon de aanvullende rol **Projectleider**, of het recht "Projecten: Toewijzen" om zelf teams samen te stellen.
