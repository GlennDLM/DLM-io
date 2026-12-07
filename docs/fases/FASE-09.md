# Fase 9 – Diensten, sales en offertes

**Masterplan:** v2 §8 (sales en leads, §8.1 pipeline, §8.2 commerciële kansen), §9 (diensten en producten), §10 (offertes), §36 fase 9.
**Status:** gebouwd en getest op branch `fase-9-sales`. Wacht op akkoord; pas daarna gaat de fase live.

## 1. Inventarisatie
- **Sales** stond in het menu als gepland onderdeel. Er waren geen diensten, leads, pipeline of offertes.
- **Rechten** voor `sales.*` en `offertes.*` bestonden al sinds fase 2 (met een bereik); een recht voor diensten ontbrak.
- **De bedrijfsgegevens** (KvK, btw, adres) bestonden al in Instellingen en worden nu op offertes gebruikt.
- **Uurtarieven** (fase 7) en **projecttemplates** (fase 6) bestonden al en worden hergebruikt.

## 2. Gebouwd

### Dienstenbibliotheek (`/sales/diensten`, masterplan §9)
- **Per dienst:**
  - naam, categorie en omschrijving;
  - verkoopprijs en eenheid (stuk, uur, maand …);
  - inkoopprijs (optioneel; alleen zichtbaar voor wie diensten mag bewerken);
  - btw-tarief en facturatie (eenmalig, per maand, per kwartaal, per jaar);
  - geschatte uren, verantwoordelijk vakgebied en standaard projecttemplate;
  - **staffels**, bijv. "vanaf 10 stuks € 85,00" (één per regel);
  - eigen voorwaarden en een schakelaar "beschikbaar voor offertes".
- **Overzicht:** gegroepeerd per categorie, met zoeken en categoriefilters.
- **Er zijn geen diensten vooraf ingevuld.** Prijzen verzinnen zou nep-data zijn; de bibliotheek wordt door De Leo Media zelf gevuld.
- **Verwijderen** gaat naar de prullenbak. Bestaande offertes veranderen daardoor niet.

### Leads en commerciële kansen (`/sales/leads`, masterplan §8 en §8.2)
- **Lead:** bedrijfsnaam, contactpersoon, e-mail, telefoon, website, plaats, KvK-nummer, herkomst, interesse in diensten, verwachte waarde, verkoopkans, opvolgdatum, verantwoordelijke en toelichting.
- **Kans bij een bestaande klant:** zelfde dossier, maar gekoppeld aan de klant, met een soort kans (bijv. extra dienst, uitbreiding, verlenging).
- **Leaddossier** (`/sales/leads/[id]`):
  - fasebalk om de lead direct te verplaatsen;
  - historie met notities, telefoongesprekken, e-mails en afspraken, plus automatische gebeurtenissen;
  - volgende opvolgdatum vastleggen;
  - knoppen Offerte maken, Omzetten naar klant, Bewerken en Verwijderen.
- **Overzicht:** tabel met zoeken (ook op L-nummer), filters op soort, fase, verantwoordelijke en open/afgerond.
- **Melding** aan de verantwoordelijke bij toewijzing, en op de opvolgdatum (ook voor verstuurde offertes zonder reactie).

### Salespipeline (`/sales/pipeline`, masterplan §8.1)
- **Kolommen per fase**, met aantal, totale waarde en gewogen waarde (waarde × kans).
- **Verplaatsen** door te slepen of via de keuzelijst op de kaart (die werkt ook op telefoon en met het toetsenbord).
- **Verloren of gestopt** vraagt altijd om een reden.
- **Fases zijn aanpasbaar** (knop Fases): naam, soort (open, gewonnen, verloren), standaard verkoopkans en volgorde. Een fase met leads kan niet worden verwijderd; er blijft altijd minstens één open fase.
- **Standaardfases** volgens het masterplan: Nieuwe lead, Eerste contact, Contact gelegd, Afspraak ingepland, Kennismaking geweest, Offerte in voorbereiding, Offerte verstuurd, Onderhandeling, Akkoord, Verloren of gestopt.
- **Automatisch bijgewerkt:** een nieuwe offerte zet de lead op "Offerte in voorbereiding", versturen op "Offerte verstuurd", acceptatie op "Akkoord".
- **Tegels** bovenaan: open leads, pipelinewaarde, gewogen waarde en vandaag op te volgen; filters "Van mij" en soort.

### Omzetten naar klant (geen dubbel dossier)
- **Omzetten** maakt een klantdossier (status actief) met de primaire contactpersoon, en zet de lead op Akkoord.
- **Bestaat de klant al** (zelfde KvK-nummer of zelfde naam, hoofdletterongevoelig), dan wordt de lead daaraan gekoppeld. Er komt nooit een tweede dossier.
- **Offertes van de lead** gaan mee naar de klant. Alles staat in het klantlogboek en het auditlog.

### Offertebouwer (`/sales/offertes`, masterplan §10)
- **Nieuwe offerte** voor een bestaande klant of een lead; contactpersoon, geldigheid, betaaltermijn, inleiding en voorwaarden worden vooraf ingevuld (uit de lead en de offertestandaarden).
- **Regels:**
  - dienst uit de bibliotheek (met prijs, eenheid, btw, frequentie en staffel);
  - uren tegen een tarief uit Instellingen → Tarieven;
  - eigen regel;
  - per regel: aantal (met decimalen), eenheid, prijs, korting %, btw, frequentie, toelichting, optioneel;
  - volgorde aanpassen en regels verwijderen.
- **Live totalen** per frequentie (eenmalig, per maand, per kwartaal, per jaar), btw per tarief, optionele regels apart, en de waarde in het eerste jaar.
- **Interne goedkeuring:**
  - wie niet zelf mag goedkeuren, biedt de offerte ter controle aan; collega's met `offertes.goedkeuren` krijgen een melding;
  - goedkeuren of "aanpassing vragen" met een opmerking;
  - een wijziging na goedkeuring zet de offerte terug naar concept.
- **Versturen** (alleen goedgekeurd, of door iemand die zelf mag goedkeuren):
  - de versie wordt bevroren (snapshot) en blijft altijd zo bewaard;
  - de lead gaat naar "Offerte verstuurd" en er komt een opvolgdatum;
  - de klant krijgt een e-mail met de link als e-mail is ingesteld; anders kopieer je de klantlink.
- **Nieuwe versie** na versturen, afwijzing of verlopen: versienummer +1, de vorige versie blijft bewaard.
- **Project aanmaken** na acceptatie: met de projecttemplate van de eerste dienst die er een heeft, het urenbudget uit de geschatte uren en een briefing met de gekozen onderdelen.
- **Historie:** alle gebeurtenissen (aangemaakt, ter controle, goedgekeurd, verstuurd, bekeken, geaccepteerd …) en alle bewaarde versies met een eigen PDF.
- **Statussen:** Concept, Ter controle, Goedgekeurd, Verstuurd, Bekeken, Geaccepteerd, Afgewezen, Verlopen. Verlopen gaat automatisch (dagelijks en bij openen).

### PDF-export
- **A4 in de huisstijl:** raspberry kop met beeldmerk, Lufga, gegevens van klant en De Leo Media, inleiding, regels, optionele onderdelen, totalen per frequentie met btw per tarief, acceptatieblok, voorwaarden, en een voettekst met KvK, btw-nummer, IBAN en paginanummers.
- **Medewerkers:** de huidige stand (gemarkeerd als concept zolang hij niet verstuurd is) of een bewaarde versie.
- **Klant:** altijd de verstuurde of geaccepteerde, bevroren versie.
- Gemaakt met `pdf-lib` op de server; geen externe dienst.

### Digitale acceptatie (publieke pagina `/o/<code>`)
- **Zonder account**, in de huisstijl en geschikt voor telefoon.
- **De klant ziet** de bevroren versie: regels, totalen, voorwaarden, PDF-download.
- **Accepteren:**
  - optionele onderdelen aanvinken (het totaal rekent direct mee);
  - naam, functie (optioneel) en een akkoordvinkje;
  - vastgelegd met naam, datum, tijd en een gehasht IP-adres; de geaccepteerde versie (met de gekozen opties) wordt apart bevroren.
- **Niet akkoord:** met een optionele reden.
- **"Bekeken"** telt alleen als er geen medewerker is ingelogd, zodat je eigen controle niet meetelt.
- **Nette meldingen** als de offerte verlopen, al beantwoord of in bewerking is (dan kan hij niet worden geaccepteerd).
- **Melding** aan de verantwoordelijke bij bekeken, geaccepteerd en afgewezen.

### Elders in de Workspace
- **Klantkaart:** tabblad Sales met kansen en offertes, en de knoppen "Kans signaleren" en "Offerte maken".
- **Instellingen:** kaart Offertes met IBAN, geldigheid, betaaltermijn, opvolgtermijn, standaard inleiding en standaard voorwaarden.
- **+ Nieuw:** Nieuwe lead en Nieuwe offerte werken nu.
- **Ctrl+K** vindt leads, kansen en offertes (ook op L- en O-nummer), binnen de eigen rechten.
- **Prullenbak:** leads, offertes en diensten zijn te herstellen. Een geaccepteerde offerte kan niet worden verwijderd.
- **Menu:** Sales (Salespipeline, Leads & kansen, Offertes, Diensten). Contracten blijft gepland (fase 10).
- **Dagelijkse taak:** `/api/cron/daily` ruimt transfers op en markeert verlopen offertes. `vercel.json` wijst nu naar deze route; `/api/cron/transfers` blijft werken.

### Rechten
- **Nieuw onderdeel** "Diensten & producten" (`diensten.bekijken/aanmaken/bewerken/verwijderen`).
- **Toegevoegd** (alleen toevoegingen, niets ingetrokken):
  - Admin: alle dienstenrechten;
  - Medewerker: eigen leads bekijken, aanmaken en bewerken, en diensten bekijken;
  - Financieel beheerder: diensten en offertes bekijken, offertes exporteren.
- **Bereik:** "eigen" betekent leads en offertes waarvan je verantwoordelijke of maker bent; met een breder bereik zie je ook die van klanten binnen je klantbereik.
- **Toewijzen** aan een collega vereist `sales.toewijzen`; fases beheren vereist `sales.bewerken` met bereik alles.
- **Server-side:** pagina's zonder recht geven 404, ook de PDF-route.

## 3. Gevonden en opgelost tijdens het testen
- **Twee knoppen "Opslaan" op Instellingen** (bedrijfsgegevens en offertes): de formulieren hebben nu elk een eigen naam, zodat ze los te gebruiken zijn (ook voor schermlezers).
- **De rooktest** gebruikte Sales als voorbeeld van een gepland onderdeel; dat is nu Rapportages. Het menu telt nu 8 werkende onderdelen.

## 4. Database
- **Migratie `diensten_sales_offertes`:**
  - nieuwe tabellen `services`, `sales_stages`, `leads`, `lead_activities`, `quotes`, `quote_lines`, `quote_versions` en `quote_events`;
  - bedrijfsinstellingen krijgen IBAN, geldigheid, betaaltermijn, opvolgtermijn, standaard inleiding en voorwaarden;
  - de nieuwe rechten voor de bestaande rollen (`ON CONFLICT DO NOTHING`).
- **Alleen toevoegingen;** er wordt niets verwijderd of gewijzigd. De seed zet de standaard pipelinefases alleen neer als er nog geen fases zijn.
- **Nieuwe pakketten:** `pdf-lib` en `@pdf-lib/fontkit` (voor de PDF met Lufga).

## 5. Tests
- `npm test`: **60 unit-tests geslaagd**, waarvan 8 nieuw: L/O-codes, standaardfases, staffelprijs, staffels uit tekst, regeltotaal met korting, totalen per frequentie en btw-tarief met optionele regels, gewogen waarde, tekst opbreken voor de PDF.
- `tests/e2e/sales.mjs` (nieuw, na auth → team → klanten): **16/16**:
  1. dienst met staffel (ongeldige staffel geweigerd);
  2. lead via + Nieuw met validatie;
  3. activiteit in de historie;
  4. verplaatsen in de pipeline, verloren vereist een reden;
  5. offertebouwer met staffel, maandelijkse en optionele regel en live totalen;
  6. versturen en klantlink;
  7. PDF;
  8. klant accepteert op een telefoonscherm met een gekozen optie;
  9. historie, twee bewaarde versies, lead op Akkoord;
  10. omzetten naar klant, een tweede lead met hetzelfde KvK-nummer wordt gekoppeld (één dossier);
  11. tabblad Sales op de klantkaart en project vanuit de offerte;
  12. kans bij bestaande klant;
  13. verwijderen en herstellen via de prullenbak;
  14. offertestandaarden met IBAN-controle;
  15. rechten: medewerker ziet alleen eigen leads, geen offertes (ook de PDF niet) en kan diensten niet beheren;
  16. Ctrl+K vindt offertes (en geen JavaScript-fouten).
- **Alle suites slagen,** twee keer achter elkaar op een lege database: auth 15, team 9, klanten 15, taken 13, projecten 13, uren 12, tools 12, sales 16, rooktest 15.
- `npm run build`, `tsc` en `eslint`: zonder fouten.

## 6. Beperkingen en openstaande punten
1. **Geen AI-hulp bij offerteteksten.** Dat vraagt een externe AI-dienst en een sleutel; dat is niet zonder akkoord ingebouwd.
2. **Na acceptatie** volgt nog geen automatisch contract, onboarding of facturatieverzoek. Dat hoort bij fase 10 (contracten) en fase 15 (financiën). Een project aanmaken kan wel.
3. **De digitale acceptatie** is een eenvoudige elektronische handtekening (naam, akkoord, tijdstip, gehasht IP). Voor een gekwalificeerde handtekening is een externe dienst nodig.
4. **Offerte-e-mail** gaat alleen als e-mail (SMTP) is ingesteld; anders kopieer je de klantlink. De herinnering na de opvolgtermijn is een melding voor de verantwoordelijke, geen automatische mail aan de klant.
5. **Dubbele leads** worden niet bij het aanmaken tegengehouden, alleen bij het omzetten (dan nooit een tweede klantdossier).
6. **De dienstenbibliotheek is leeg** tot De Leo Media de eigen diensten en prijzen invoert.

## 7. Livegang (na akkoord)
- Samenvoegen naar `main`; Vercel draait de migratie automatisch.
- **Controleer in Vercel** dat `CRON_SECRET` gezet is (bestond al voor fase 8); de dagelijkse taak heet nu `/api/cron/daily`.
- **Optioneel:** vul in Instellingen → Offertes het IBAN en de standaardvoorwaarden in, en voeg de diensten toe.
