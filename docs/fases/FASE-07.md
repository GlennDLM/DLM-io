# Fase 7 – Planning, urenregistratie en losse uren

**Masterplan:** v2 §14 (planning en capaciteit), §15 (urenregistratie), §16 (losse uren en meerwerk), §36 fase 7.
**Status:** goedgekeurd en live (7 december 2026).

## 1. Inventarisatie
- **Rechten:** `planning`, `uren`, `losse_uren` en `financien` stonden al in de rollen.
- **Ontbrekende rechten:** medewerkers en stagiairs konden geen eigen afspraken of verlof aanmaken en hun eigen uren niet corrigeren. Dat is in deze fase aangevuld (zie §4).
- **Projecten** toonden "geregistreerde uren volgen in fase 7".
- **"Losse uren registreren"** stond uitgeschakeld in het "+ Nieuw"-menu.

## 2. Gebouwd

### Urenregistratie (masterplan §15)
- **Timer in de bovenbalk** (klokje).
  - Starten met of zonder omschrijving; hij loopt live mee.
  - Stoppen = opslaan als registratie (naar boven afgerond op hele minuten, op de startdag) of weggooien.
  - Een nieuwe timer slaat een lopende eerst op.
- **Direct vanuit een taak, project of klant:** de knoppen "Timer starten" en "Uren boeken" zetten de koppeling meteen goed.
- **Handmatig boeken:**
  - **Tijd** in elke notatie: `1:30`, `1,5`, `90m` of `2u15`.
  - **Gegevens:** datum, omschrijving, taak / project / klant, type werk, declarabel ja/nee, en soort (contract/project, los werk of intern).
  - **Koppeling:** een gekozen taak bepaalt project en klant; de server controleert of je die mag zien.
  - **Grenzen:** maximaal 24 uur per dag en niet verder dan een week vooruit.
- **Mijn uren:** een weekoverzicht per dag met totalen, plus weektotaal tegenover contracturen, declarabel, maandtotaal en het aantal registraties dat ter goedkeuring staat of is afgekeurd.
- **Goedkeuren** (recht `uren.goedkeuren`, bijvoorbeeld een teamlead voor het eigen team):
  - per registratie, per selectie of "alles van iemand goedkeuren";
  - afkeuren vraagt een reden, en de medewerker krijgt een melding;
  - afgekeurde uren kan de medewerker aanpassen, waarna ze opnieuw ter goedkeuring gaan;
  - goedgekeurde uren zijn niet meer te wijzigen of te verwijderen;
  - wie uren mag goedkeuren met bereik "alles" (de directie) krijgt eigen uren direct goedgekeurd; ieder ander keurt nooit eigen uren goed.
- **Geregistreerde uren** staan op de taak (tegenover de schatting) en op het project (tegenover het urenbudget, met het declarabele deel).

### Losse uren en meerwerk (masterplan §16)
- **Indienen** via "Losse uren registreren" (in het "+ Nieuw"-menu en op de pagina):
  - klant (of "intern / nog in te delen"), datum, uren en werkzaamheden;
  - waarom het los werk is, optioneel een project, en opmerkingen;
  - prijsafspraak ja/nee; bij ja is een omschrijving verplicht.
- **Na indienen krijgt Arshed een melding.** Dat gaat naar iedereen die losse uren mag verwerken via een rol; is er niemand, dan naar de super admins.
- **Inbox voor Arshed** (wie `losse_uren.goedkeuren` met bereik "alles" heeft):
  - tabbladen: nieuw, ter beoordeling, info nodig, nog te factureren, klaar voor facturatie, gefactureerd, contract / niet-declarabel / afgewezen, en alles;
  - groeperen per medewerker, klant of maand;
  - tellers: te verwerken, wacht op info, nog te factureren (uren en bedrag) en openstaande facturatiewaarde.
- **Verwerken per registratie** (masterplan §16.3):
  - goedkeuren als declarabel (met klant en uurtarief) of als niet-declarabel;
  - verwerken binnen een contract of urenbudget;
  - aanvullende informatie opvragen (de vraag is verplicht en de medewerker ziet hem en vult aan);
  - afwijzen met verplichte toelichting;
  - koppelen aan een project en de klant indelen;
  - te factureren uren corrigeren en korting toepassen;
  - **de volledige historie blijft zichtbaar** (van → naar).
- **Statusverloop** (masterplan §16.5): ingediend → ter beoordeling → goedgekeurd → klaar voor facturatie → gefactureerd → betaald. Daarnaast: info nodig, binnen contract, niet-declarabel en afgewezen.
- **Medewerkers zien de status van hun eigen losse uren, maar nooit tarieven of bedragen.** Die worden aan de serverkant weggelaten.

### Facturatievoorbereiding (masterplan §16.4)
- **"Nog te factureren"** groepeert goedgekeurde uren per klant en maand, zoals in het voorbeeld uit het masterplan: werkzaamheden, medewerker en uren.
- **Verschillende uurtarieven worden apart berekend**, met korting, en het totaal staat exclusief btw. Je kunt per regel aan- of uitvinken wat mee moet.
- **Facturatieverzoek (F-0001):** de uren gaan naar "klaar voor facturatie" en blijven aan het verzoek gekoppeld.
  - **Nooit dubbel factureren:** alleen goedgekeurde uren zonder verzoek kunnen worden meegenomen, in één atomaire bewerking. Als iets intussen al verwerkt is, wordt er niets aangemaakt.
  - **Vervolgstappen:** open → gefactureerd → betaald; de uren volgen mee. Annuleren zet de uren terug naar "goedgekeurd".
  - **Volledige facturatie** volgt in fase 15: boekhoudkoppeling, factuurnummers en ook facturen voor projecten en contracten.

### Tarieven (Instellingen → Tarieven)
- **Uurtarieven** met naam en bedrag (exclusief btw), een standaardtarief, en actief/niet actief.
- **Per klant een afwijkend tarief.** Bij goedkeuren wordt het klanttarief voorgeselecteerd, anders het standaardtarief. Het tarief van het moment van goedkeuren wordt vastgelegd.
- **Er zijn bewust geen tarieven voorgevuld.** Die stel je zelf in; zonder tarief kan Arshed losse uren niet als declarabel goedkeuren.

### Agenda (masterplan §14)
- **Week- en maandweergave**, met de agenda's **persoonlijk**, **team** (met planningsrecht op team, vakgebied of alles) en **bedrijf**.
- **Soorten:** afspraak, shoot/opname, overleg, bedrijfsagenda, verlof, afwezig en overig. Je kunt collega's uitnodigen; zij krijgen een melding.
- **Verlof en afwezigheid** zijn zichtbaar voor collega's. Bij "afwezig" zien collega's geen reden of notitie (geen medische gegevens).
- **Deadlines** van taken, projectdeadlines en mijlpalen staan er automatisch in.
- **De bedrijfsagenda beheert** wie planningsrechten heeft met bereik "alles".
- **Koppeling met Google Agenda of Outlook** volgt in fase 18.

### Teamplanning en capaciteit (masterplan §14)
- **Per week, per medewerker:**
  - beschikbaar = contracturen over de werkdagen, min dagen verlof/afwezigheid;
  - gepland = de geschatte uren van open taken met een deadline in die week, plus afspraken;
  - ruimte en belasting (groen, oranje vanaf 85%, rood bij overbezetting);
  - geregistreerde uren, aantal afwezige dagen en taken zonder schatting.
- **Zonder contracturen** toont de planning "contracturen invullen" in plaats van een misleidende belasting.
- **Per vakgebied** de geplande tegenover de beschikbare uren.
- **Zichtbaar voor** wie planning mag bekijken voor team, vakgebied of alles, zodat een teamlead ziet wie er nog ruimte heeft.

### Elders
- **Menu:** **Planning & uren** met tabbladen Mijn uren, Losse uren & meerwerk, Agenda, Teamplanning en Uren goedkeuren (alleen wat je mag zien).
- **Dashboard:** widgets **Mijn uren** (deze week) en, voor Arshed, **Losse uren te verwerken**.
- **Nieuwe meldingen:** uren afgekeurd, nieuwe losse uren, status losse uren gewijzigd en uitnodiging voor een afspraak. Allemaal in te stellen onder Mijn account.

## 3. Gevonden en opgelost tijdens het testen
- **Losse uren zonder prijsafspraak** konden niet worden ingediend: het lege afsprakenveld werd geweigerd, zonder zichtbare melding. Dat geldt ook voor andere velden die niet in elk formulier staan (tijden bij verlof, korting en tarief bij een niet-declarabel besluit). Ze zijn nu optioneel.
- **Verlof opslaan gaf "Er ging iets mis",** omdat de koppelfunctie een taakveld meegaf dat agenda-items niet hebben.
- **Na het verwerken van losse uren verdween het venster** voordat de bevestiging verscheen (de registratie viel uit de lijst). Het venster blijft nu tot het zelf sluit.
- **Teamplanning:** medewerkers zonder contracturen stonden als "overbezet".
- **De agendaknop "Nieuw"** botste met het "+ Nieuw"-menu; hij heet nu "Agenda-item".

## 4. Database
- **Migratie `planning_uren_losse_uren`, nieuwe tabellen:**
  - `calendar_events` en `calendar_attendees`;
  - `time_entries` en `running_timers`;
  - `hourly_rates`;
  - `loose_hours` (met L-0001-nummer, vastgelegd tarief, korting, gecorrigeerde uren en de koppeling aan het facturatieverzoek) en `loose_hours_events` (historie);
  - `invoice_requests` (F-0001).
- **Nieuwe kolom:** `clients.rate_id`.
- **Rechten aangevuld bij bestaande rollen.** De migratie voegt alleen rechten toe en wijzigt geen bestaande:
  - medewerker en stagiair krijgen eigen afspraken en verlof (planning aanmaken/bewerken/verwijderen, bereik eigen), eigen uren corrigeren en verwijderen, en eigen losse uren aanvullen;
  - stagiair en freelancer krijgen losse uren indienen en bekijken;
  - de standaardrollen in de code zijn gelijk getrokken.

## 5. Tests
- `npm test`: **48 unit-tests geslaagd**, waarvan 7 nieuw:
  - tijdnotaties;
  - timer-afronding;
  - weken en ISO-weeknummers;
  - capaciteit met verlof;
  - meerdaagse en nachtelijke agenda-items;
  - facturatie per tarief met korting;
  - geen statuswissel meer na facturatie.
- `tests/e2e/uren.mjs` (nieuw): **12/12**:
  1. uren boeken op een taak (validatie, klant volgt uit de taak);
  2. timer;
  3. losse uren indienen, ook intern;
  4. tarieven centraal en per klant;
  5. info opvragen en aanvullen;
  6. goedkeuren als declarabel met klanttarief en correctie;
  7. facturatieverzoek per klant en maand, per tarief, nooit dubbel; de medewerker ziet geen bedragen;
  8. uren goedkeuren en afkeuren, en opnieuw indienen;
  9. uren op het project;
  10. agenda (verlof, shoot met uitnodiging, team, week en maand);
  11. teamplanning met verlof;
  12. mobiel zonder horizontale scroll.
- **De overige suites slagen ook.** De rooktest telt nu zeven menu-onderdelen. In de team-test is één selector exact gemaakt: die zocht de tekst "Voorbereid" en vond ook "facturatievoorbereiding".

## 6. Beperkingen en openstaande punten
1. **Bijlagen** bij uren en losse uren komen met bestanden in fase 13.
2. **Contracten en urenbudgetten per contract** komen in fase 10. "Binnen contract verwerkt" legt nu de status en een toelichting vast.
3. **Volledige facturatie, de boekhoudkoppeling en de winstgevendheid** komen in fase 15.
4. **Verlof goedkeuren en verlofsaldo** komen met personeelszaken in fase 16. Nu zet een medewerker verlof zelf in de agenda.
5. **Een koppeling met Google Agenda of Outlook** komt in fase 18.
6. **Een supportverzoek koppelen aan losse uren** komt met support in fase 14.

## 7. Livegang
1. Voeg `fase-7-planning-uren` samen met `main`. De migratie voegt alleen toe.
2. **Stel tarieven in** onder Instellingen → Tarieven: minstens een standaardtarief, en eventueel afwijkende klanttarieven.
3. **Vul de contracturen en werkdagen** van iedereen in onder Team. Anders kan de teamplanning geen capaciteit berekenen.
4. **Geef Arshed de aanvullende rol Financieel beheerder.** Dan komen losse uren bij hem binnen en mag hij facturatieverzoeken maken.
5. **Wie uren van het team moet goedkeuren,** krijgt de aanvullende rol Teamlead (of het recht "Uren: Goedkeuren").
