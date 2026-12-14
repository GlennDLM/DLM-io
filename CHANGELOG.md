# Changelog

## [0.17.1] – 2026-12-14 – Transfertool: onbeperkt aantal bestanden en SVG

### Gewijzigd
- **Transfertool:** geen maximum meer op het aantal bestanden per transfer (was 50). De grenzen per bestand, per transfer en voor de totale opslag blijven gelden.
- Bij veel bestanden worden de uploadlinks in één keer klaargezet en de bestanden met 8 tegelijk gecontroleerd. Mislukken er meerdere, dan staat het aantal in de melding.

### Opgelost
- **SVG en andere tekstbestanden (bijv. .txt, .json, .csv) gaven "niet (volledig) geüpload" terwijl de upload wel gelukt was.** De controle na het uploaden vroeg de opslag om een gecomprimeerd antwoord. Cloudflare comprimeerde dan goed comprimeerbare bestanden en meldde een andere grootte. Nu wordt de echte grootte opgevraagd, met een terugval via een byte-range als de opslag geen lengte meldt. Dit geldt ook voor de andere uploads in de Workspace.

## [0.17.0] – 2026-12-14 – Fase 12B: hosting en domeinbeheer

### Toegevoegd
- **Werkplek Hosting & domeinen:** één inventaris van hosting, domeinen, e-mail, licenties en overige posten, per klant of intern. Met leverancier, pakket, verlengdatum, periode, verantwoordelijke en koppeling aan een website of hostingpakket.
- Tellers, filters (soort, status, leverancier, klant, mijn posten, verlenging nodig, SSL/bereikbaarheid) en zoeken.
- **Verlengingen:** kalender per maand voor 30 tot 365 dagen vooruit, met "Verlopen, actie nodig".
- **Verlenging vastleggen** schuift de datum een periode op en maakt met één vinkje een facturatieverzoek aan.
- **Opzeggen:** de post loopt door tot de verlengdatum en wordt daarna automatisch beëindigd.
- **Dagelijks automatisch:**
  - herinneringstaak voor de verlengdatum (nooit dubbel);
  - automatisch verlengen met optioneel een facturatieverzoek per periode;
  - SSL- en bereikbaarheidscontrole van domeinen, met een melding bij een nieuw probleem.
- **Winstgevendheid per klant:** omzet, kosten en marge per maand. Alleen met financiële rechten; ontbrekende prijzen worden gemeld en niet verzonnen.
- **CSV-import** van een bestaande domeinenlijst, met reden per overgeslagen regel.
- Tabblad **Hosting & domeinen** op de klantkaart, blok op de websitepagina, **+ Nieuw → Nieuw domein of hosting**.
- Rechtenmodule `hosting` met bereik. Inkoopprijs en marge alleen met `financien.bekijken`.

### Gewijzigd
- Facturatieverzoeken bij Losse uren tonen de hostingpost waar ze vandaan komen.
- De prullenbak kent hostingposten.
- Webdesign-e2e: de controle op geplande werkplekken hangt niet meer aan 12B.

### Database
- Migratie `20261215090000_hosting`: tabellen `hosting_assets` en `hosting_events`, kolom `hosting_asset_id` op `invoice_requests`, rechten voor bestaande rollen. Alleen toevoegen.

### Nog niet in deze fase
- Koppelingen met registrars/providers, uptime-monitoring per minuut, echte facturatie (financiële fase), SEO (12C).

## [0.16.0] – 2026-12-14 – Fase 12A: werkplek Webdesign

### Toegevoegd
- Menuonderdeel **Werkplekken** met een overzicht per vakgebied. Webdesign is beschikbaar; de andere werkplekken tonen in welke subfase ze komen.
- **Werkplek Webdesign:** alle websites met status (gepland, briefing, ontwerp, in ontwikkeling, ter review, live, offline), platform, staging, project, verantwoordelijke, labels en volgend onderhoud. Tellers, "in aanbouw" met voortgang, filters en zoeken.
- **Websitebriefing** met zeven vaste onderdelen; definitief maken zet de status door naar Ontwerp.
- **Sitemap** in maximaal drie niveaus met status per pagina en wie het oppakt. De voortgang volgt uit de sitemap. Een lijst plakken met inspringing maakt de pagina's in één keer aan.
- **Onderhoud** maandelijks, per kwartaal of jaarlijks: beurt vastleggen met checklist en opmerkingen, historie, planning per website. Een week vooraf komt er automatisch een taak (nooit dubbel). De checklist is te beheren.
- **Portfolio** met schermafbeelding en korte tekst.
- Nieuwe website via + Nieuw. Websites op de klantkaart tonen hun status en linken naar de werkplek.
- Websites in de prullenbak (herstellen met briefing, sitemap en historie).
- Rechtenmodule `webdesign` met bereik (eigen, vakgebied, team, toegewezen, alles).

### Gewijzigd
- Een website verwijderen op de klantkaart verplaatst hem nu naar de prullenbak.
- Rooktest: het menu heeft nu 11 vaste onderdelen.

### Database
- Migratie `20261214090000_webdesign`: extra kolommen op `client_websites`; nieuwe tabellen voor briefings, sitemappagina's, onderhoudschecklists, onderhoudsbeurten en websitehistorie; `website_id` op opgeslagen bestanden; rechten voor bestaande rollen. Alleen toevoegen; bestaande websites worden Live.

### Nog niet in deze fase
- Hosting, domeinen, SSL en licenties (12B), SEO (12C), uptime-monitoring en automatische schermafbeeldingen.

## [0.15.0] – 2026-12-10 – Fase 11: rapportagebouwer

### Toegevoegd
- Onderdeel **Rapportages** in het menu: Alle rapportages, Planning, Sjablonen en Gedeeld.
- Rapportages per klant (optioneel project) met type, periode, verantwoordelijke, controleur en deadline. Statussen: concept, in voorbereiding, wacht op input, ter controle, goedgekeurd, gedeeld, gearchiveerd.
- Visuele bouwer met blokken: voorblad, tussenkop, tekst, opsomming, kerncijfers (met vorige periode en doel), lijn- en staafgrafiek, tabel, doelstelling, afbeelding/screenshot en uitgevoerde werkzaamheden. Live voorbeeld zoals de klant het ziet, automatisch opslaan, blokken verplaatsen, verbergen en verwijderen.
- Ontbrekende waarden blijven leeg en worden getoond als "Geen gegevens", nooit als 0. Elk blok kan een bron hebben (bijv. "Google Analytics, handmatig ingevoerd").
- CSV-import voor grafieken en tabellen (Nederlandse en Engelse getalnotatie).
- Gegevens uit de Workspace ophalen: afgeronde taken en uren per soort werk in de periode, uren en taken tegenover de vorige periode, projectvoortgang. Met bron en ophaalmoment.
- Input vragen aan een collega per blok (melding en e-mail).
- Goedkeuren legt een vaste versie vast; heropenen kan, gedeelde versies blijven ongewijzigd.
- Delen via een beveiligde link (`/r/<code>`) met vervaldatum (30/90/365 dagen of geen), optioneel per e-mail. Intrekken kan altijd; weergaven en PDF-downloads worden geteld (niet als een medewerker kijkt).
- PDF in de huisstijl, met DLM-logo en klantlogo op het voorblad. Concept-PDF met watermerk voor intern gebruik.
- Zes standaardsjablonen (masterplan §18.3); eigen sjablonen maken en bewerken, of een rapportage opslaan als sjabloon (zonder ingevulde cijfers en teksten).
- Planning: per maand welke rapportages klaar moeten, wat ontbreekt en op wie wordt gewacht. Terugkerende rapportages (maand/kwartaal/jaar) worden dagelijks automatisch klaargezet voor de afgelopen periode; nooit dubbel.
- Klantlogo uploaden op de klantkaart (wordt PNG, max. 512 px breed).
- Tabblad Rapportages op de klantkaart, Nieuwe rapportage in + Nieuw, rapportages in de prullenbak.

### Gewijzigd
- Rooktest: het menu heeft nu 10 vaste onderdelen.

### Database
- Migratie `20261210090000_reports`: tabellen voor rapportages, sjablonen, historie, versies, deellinks en planning, plus `report_id` op opgeslagen bestanden (alleen toevoegen).

### Nog niet in deze fase
- AI-ondersteuning bij het schrijven (§18.5) en automatische koppelingen met externe bronnen (Google Analytics, Search Console, Meta, Google Ads). Cijfers uit die bronnen voer je nu handmatig of via CSV in.

## [0.14.2] – 2026-12-08 – Transfers verwijderen

### Toegevoegd
- Ingetrokken en verlopen transfers verwijderen uit het overzicht: per transfer (prullenbakje in de lijst of knop Verwijderen in het zijpaneel) of allemaal tegelijk ("Ingetrokken en verlopen verwijderen").
- Verwijderde transfers staan in de prullenbak en zijn te herstellen; definitief verwijderen volgt de gewone bewaartermijn.
- Actieve transfers moeten eerst worden ingetrokken. Medewerkers verwijderen alleen hun eigen transfers; wie alles mag zien ook die van anderen.

### Database
- Migratie `20261208120000_transfer_deleted_at`: kolom `deleted_at` op `transfers` (alleen toevoegen).

## [0.14.1] – 2026-12-08 – Fasesoverzicht in de Workspace

### Toegevoegd
- Pagina **Fases** (`/fases`, onderaan het menu): per opgeleverde fase wat er is gebouwd en waar je het vindt, met links naar de onderdelen. Links verschijnen alleen voor wie het onderdeel mag zien; de onderdelen controleren de rechten zelf opnieuw.
- Link "Wat is er per fase gebouwd" in de dashboardwidget Ontwikkelroadmap.
- Rooktest controleert het menu (nu 9 vaste onderdelen) en de fasepagina.

## [0.14.0] – 2026-12-07 – Fase 10: contracten en klantonboarding

### Toegevoegd
- Contractbeheer: diensten (bibliotheek of vrij) met frequentie, looptijd, opzegtermijn, stilzwijgende verlenging, inbegrepen uren, meerwerktarief, deliverables, facturatiedag, notities en ondertekende documenten.
- Opzeggen met automatisch berekende einddatum, opzegging intrekken, handmatig verlengen en beëindigen.
- Automatisch (dagelijks, bij starten en met "Nu bijwerken"): terugkerend werk als taak, maandelijks facturatieverzoek met regels, verlengingssignaal (taak en melding), automatisch verlengen of beëindigen. Nooit dubbel; elke actie staat in een log.
- Urengebruik per maand tegenover de inbegrepen uren, met meerwerk in uren en euro.
- Klantonboarding: templates per dienst (4 standaardtemplates uit masterplan §20), trajecten met statussen per onderdeel, controleren en afkeuren, blokkerende onderdelen op het project.
- Publieke intakepagina `/i/<code>`: aanleveren van antwoorden, bestanden en toegang zonder account; wachtwoorden worden geweigerd.
- "Overdragen naar uitvoering" op een geaccepteerde offerte: contract, project en onboarding in één keer, idempotent.
- Tabbladen Contracten en Onboarding op de klantkaart, Nieuw contract in + Nieuw, contracten in Ctrl+K, contracten en onboardings in de prullenbak, contractkoppeling bij facturatieverzoeken.
- Instellingen: signaleringstermijn voor contracten en standaard welkomsttekst voor de intake. Diensten krijgen een onboardingtemplate.

### Gewijzigd
- Rollen aangevuld (alleen toevoegingen): nieuw onderdeel Klantonboarding; Medewerker mag toegewezen onboardings bekijken en bewerken, Projectleider bekijken.
- Een project vanuit een offerte wordt aan die offerte gekoppeld; nogmaals aanmaken maakt geen tweede project.
- Contracten en Onboarding staan in het menu als werkende onderdelen.

### Opgelost
- De schakelaar (o.a. meldingsvoorkeuren en designcomponenten) bleef bij "aan" niet binnen de kaders.

## [0.13.0] – 2026-12-07 – Fase 9: diensten, sales en offertes

### Toegevoegd
- Dienstenbibliotheek: prijzen, eenheid, inkoopprijs (afgeschermd), btw, frequentie, staffels, geschatte uren, vakgebied, projecttemplate en voorwaarden. Geen vooraf ingevulde prijzen.
- Leads en commerciële kansen bij bestaande klanten, met leaddossier, historie (notities, gesprekken, afspraken), opvolgdatum en meldingen.
- Salespipeline met aanpasbare fases (de 10 uit het masterplan staan klaar), slepen of kiezen, verplichte reden bij verloren, (gewogen) waarde per fase.
- Omzetten van lead naar klant zonder dubbel dossier (koppelt aan een bestaande klant met hetzelfde KvK-nummer of dezelfde naam).
- Offertebouwer: diensten, uren tegen tarief en eigen regels, korting, optionele regels, live totalen per frequentie en btw-tarief, interne goedkeuring, versturen met bevroren versie, nieuwe versies, historie, project aanmaken na acceptatie.
- PDF-export in de huisstijl (Lufga) voor medewerkers en klant.
- Publieke offertepagina met digitale acceptatie (optionele onderdelen kiezen, naam, akkoord), afwijzen met reden, automatische status Bekeken en Verlopen.
- Tabblad Sales op de klantkaart, kaart Offertes in Instellingen, Nieuwe lead en Nieuwe offerte in + Nieuw, leads en offertes in Ctrl+K en de prullenbak.
- Dagelijkse taak `/api/cron/daily` (transfers opruimen en offertes laten verlopen).

### Gewijzigd
- Rollen aangevuld (alleen toevoegingen): nieuw onderdeel Diensten & producten; Medewerker krijgt eigen leads en diensten bekijken; Financieel beheerder krijgt diensten en offertes bekijken en offertes exporteren.
- Sales staat in het menu als werkend onderdeel (Contracten blijft gepland voor fase 10).

## [0.12.0] – 2026-12-07 – Fase 8: tools-omgeving en transfertool

### Toegevoegd
- Pagina Tools: overzicht met categorieën, zoeken en persoonlijke favorieten (ook in het menu en op het dashboard).
- Toolbeheer: categorie, intern/extern, openen in nieuw tabblad of binnen de Workspace, zichtbaarheid per rol en vakgebied (server-side gefilterd).
- Interne tools: UTM-generator, SEO-preview en wachtwoordgenerator.
- Transfertool: meerdere grote bestanden (rechtstreeks naar S3/R2), ontvangers, persoonlijk bericht, verloopdatum, optioneel wachtwoord (met blokkade tegen raden), koppeling aan klant/project, publieke downloadpagina, downloadlog, melding bij eerste download, intrekken, historie.
- Automatisch opruimen van verlopen transfers en afgebroken uploads (dagelijkse Vercel Cron), opslaglimieten tegen onverwachte kosten.
- Optioneel eigen transferdomein (transfer.deleomedia.nl) dat alleen de downloadpagina's toont.

### Gewijzigd
- Rollen aangevuld (alleen toevoegingen): Admin en Medewerker krijgen de transfertool (medewerkers voor eigen transfers).

## [0.11.0] – 2026-12-07 – Fase 7: planning, urenregistratie en losse uren

### Toegevoegd
- Urenregistratie: timer in de bovenbalk en vanuit taak/project/klant, handmatig boeken (1:30, 1,5, 90m …), Mijn uren per dag/week/maand, goedkeuren en afkeuren met reden, geregistreerde uren op taak en project.
- Losse uren & meerwerk: indienen (met prijsafspraak), inbox voor Arshed met statusflow, info opvragen, goedkeuren (declarabel/niet-declarabel/binnen contract), correcties met historie, afwijzen; medewerkers zien nooit tarieven of bedragen.
- Facturatievoorbereiding: groeperen per klant en maand, apart per tarief met korting, facturatieverzoeken (F-0001) die uren nooit dubbel laten factureren; gefactureerd/betaald/annuleren.
- Tarieven: centraal en afwijkend per klant (Instellingen → Tarieven).
- Agenda: week/maand, persoonlijk/team/bedrijf, afspraken, shoots, verlof en afwezigheid (zonder reden voor collega's), uitnodigingen, deadlines en mijlpalen.
- Teamplanning: capaciteit per medewerker en vakgebied (contracturen, werkdagen, verlof, geplande en geregistreerde uren, overbezetting).
- Menu Planning & uren, dashboardwidgets Mijn uren en Losse uren te verwerken, snelle acties Losse uren registreren en Uren boeken, nieuwe meldingen.

### Gewijzigd
- Bestaande rollen aangevuld (alleen toevoegingen): medewerkers en stagiairs mogen eigen afspraken/verlof aanmaken en eigen uren en losse uren corrigeren.

## [0.10.0] – 2026-12-03 – Fase 6: projectmanagement

### Toegevoegd
- Projecten: overzicht met voortgang, huidige fase, vakgebieden en deadlinestatus; filters en zoeken.
- Projectpagina: briefing, fases (afronden zet de volgende actief), mijlpalen, opleveringen met revisies en akkoord, voortgang, urenbudget tegenover geschatte uren, projectbudget (gevoelig), team met vakgebieden, logboek.
- Projecttemplates: de 8 uit masterplan §12.2 staan klaar; zelf aan te maken met fases en standaardtaken.
- Tabblad Afhankelijkheden: één overzicht per project van wie op wie wacht (per persoon, eerst oppakken, alle relaties incl. subtaken, toevoegen/verwijderen). Een hoofdtaak wacht op zijn open subtaken.
- Taken: koppeling aan project en fase, filter op project, afhankelijkheden ("wacht op") die afronden blokkeren, kringdetectie.
- Rechten per bereik voor projecten; budget alleen met projectbudgetten-rechten; teamleden zien projecttaken.
- Meldingen voor nieuw teamlid/projectleider en voor revisie/akkoord op opleveringen.
- Tabblad Projecten op de klantkaart, dashboardwidget Mijn projecten, Nieuw project in + Nieuw, projecten in Ctrl+K en de prullenbak.

## [0.9.0] – 2026-12-02 – Fase 5: takenmanagement en communicatie

### Toegevoegd
- Mijn werk: eigen taken per deadline, tellers, ter controle bij jou, recente meldingen, snel toevoegen.
- Taken: lijst en kanbanbord (slepen tussen kolommen), weergaven (mijn, betrokken, alle, zonder verantwoordelijke, terugkerend), filters in de URL.
- Taakpagina: 10 statussen, prioriteit, soort werk, klant, deadline, geschatte tijd, subtaken, checklist, betrokkenen, reacties met @vermeldingen, taaklogboek, oppakken.
- Terugkerende taken (week, maand, kwartaal, jaar): volgende wordt bij afronden aangemaakt.
- Rechten: toewijzen aan anderen alleen met `taken.toewijzen`, Goedgekeurd alleen met `taken.goedkeuren`, bereik per rol overal toegepast.
- Meldingen: bel met teller, pagina `/meldingen`, meldingen voor toewijzing, vermelding, reactie, ter controle, afgerond en deadlines; e-mailvoorkeuren per soort in Mijn account.
- Tabblad Taken op de klantkaart, dashboardwidget Mijn taken, Nieuwe taak in + Nieuw, taken in Ctrl+K en in de prullenbak.

### Opgelost
- Thema of kleur wijzigen zou meldingsvoorkeuren wissen (voorkeurenschema filterde onbekende velden).

## [0.8.1] – 2026-12-02 – Fase 4: team bij de klant

### Toegevoegd
- "Team bij deze klant": per teamlid vakgebieden (in dienstkleur) en/of een vrije rol (bijv. Strateeg); accountmanager kan ook vakgebieden hebben. Vastgelegd in klantlogboek en auditlog.

### Gewijzigd
- Betrokken medewerkers worden niet meer in het klantformulier gekozen maar in de teamkaart.
- Een vakgebied dat in een klantteam gebruikt wordt, kan niet worden verwijderd.

## [0.8.0] – 2026-12-02 – Fase 4: CRM en klantdossiers

### Toegevoegd
- Klantenoverzicht met zoeken (ook op contactpersoon en klantnummer), filters in de URL (status, gezondheid, accountmanager, tag) en paginering.
- Klantkaart met tabbladen Overzicht, Bedrijfsgegevens, Contactpersonen, Communicatie en Historie; vestigingen en extra websites.
- Contactpersonen met rollen (primair, financieel, marketing, mag goedkeuren), beslissingsbevoegdheid en communicatievoorkeur; overzicht `/klanten/contactpersonen`.
- Klantgezondheid: handmatige score met verplichte reden plus feitelijke signalen (laatste contact, ontbrekende contactpersoon/accountmanager).
- Interne notities en contactmomenten (telefoon, afspraak, e-mail), vastpinnen, filter.
- Klantlogboek met automatische gebeurtenissen.
- CSV-import (eerst controleren, dubbele klanten nooit overschreven) en CSV-export (volgt filters en bereik, Excel-vriendelijk, beschermd tegen CSV-injectie).
- Rechten per bereik (alles / vakgebied / team / toegewezen / eigen) in overzicht, klantkaart, export, zoeken en acties.
- Ctrl+K doorzoekt klanten en contactpersonen (server-side, binnen rechten).
- Dashboardwidget "Mijn klanten"; "Nieuwe klant" in het + Nieuw-menu; klanten in de prullenbak.
- End-to-end test fase 4 en unit-tests voor CSV en gezondheidssignalen.

### Beveiliging
- Paginatitels van klantkaarten en medewerkerprofielen volgen nu dezelfde toegangscontrole als de pagina (namen lekten via de titel).

## [0.7.0] – 2026-12-02 – Fase 3: medewerkers en persoonlijke dashboards

### Toegevoegd
- Deploy: previews van branches worden overgeslagen en draaien nooit migraties op de productiedatabase; alleen `main` gaat live.
- Geen leidinggevenden: gelijkwaardige cultuur, zeggenschap loopt via rollen en rechten (migratie `geen_leidinggevenden`).
- Medewerkersprofielen (voor/achternaam, telefoon, foto, functie, afdeling, vakgebieden, begeleider, contracturen, werkdagen, start/eind) en status "Voorbereid".
- Team: overzicht van collega's met zoeken/filters, profielpagina, medewerker toevoegen/bewerken/uitnodigen, "Huidige medewerkers voorbereiden".
- Profielfoto's (WebP 256×256, alleen voor ingelogde gebruikers).
- Instellingen → Organisatie: afdelingen en vakgebieden (met dienstkleur).
- Persoonlijk dashboard met widgets (profiel, team, notities, beveiliging, activiteit, nieuwe collega's, tools, teamoverzicht, roadmap); verplaatsen, verbergen, herstellen.
- Persoonlijke voorkeuren per gebruiker in de database (thema, kleurindeling, menu, dashboard), met cookie voor weergave zonder flits.
- End-to-end test fase 3.

### Gewijzigd
- Uitnodigen en profiel/rollen bewerken gaat via Team; Gebruikers blijft voor account en beveiliging.

### Opgelost
- Gedeeltelijke voorkeurwijziging zette andere voorkeuren terug (Zod 4-defaults in `.partial()`).
- `/api/…` werd door de routepoort als onbekende pagina behandeld.
- Setup sloeg voor- en achternaam niet apart op.

## [0.6.0] – 2026-12-01 – Fase 2: authenticatie, rollen en rechten

### Toegevoegd
- Inloggen, tweestapsverificatie (TOTP + herstelcodes, verplicht per rol), uitnodigingen, wachtwoordherstel, eerste installatie (`/setup`), Mijn account.
- Sessies in de database (gehashte tokens, tokenrotatie, verval), vergrendeling na 5 mislukte pogingen, Argon2id-wachtwoorden, versleutelde 2FA-sleutels.
- Rechtenmodel per onderdeel × handeling × bereik; 8 standaardrollen volgens het masterplan; eigen rollen en rechtenmatrix.
- Beschermregels: super admins alleen door super admin, laatste super admin beschermd, geen rechten hoger dan eigen rechten, tijdelijke toegang.
- Server-side rechtencontrole op alle pagina's en serveracties; menu en knoppen per recht.
- Beheerschermen: Gebruikers, Rollen & rechten, Beveiliging (sessies), Logboek (wijzigingen en beveiliging apart), Prullenbak (herstellen; definitief verwijderen na bewaartermijn).
- End-to-end test fase 2 en unit-tests voor rechten en beleid.

### Gewijzigd
- Merklettertype Lufga (Regular, Medium, SemiBold) zelf gehost via `next/font/local`; Outfit verwijderd.

### Opgelost
- Lettertype werd niet op de body toegepast (`@theme inline` maakt geen echte `--font-sans`-variabele); body verwijst nu rechtstreeks naar Lufga.
- Open punt fase 1: dubbele weergave van een pagina na doorverwijzing/snelle navigatie (oorzaak: `loading.tsx` van de routegroep, verwijderd).

## [0.5.0] – 2026-12-01 – Automatisch online zetten

### Toegevoegd
- Klaar voor automatische deploys via Vercel (regio Frankfurt) met Neon-database: `vercel-build` voert migraties en basisgegevens uit, `vercel.json`, `DIRECT_URL` voor migraties.
- Tijdelijke wachtwoordpoort (HTTP Basic) voor online omgevingen tot fase 2; `/api/health` en statische bestanden blijven bereikbaar.
- Stappenplan in de README.

## [0.4.0] – 2026-12-01 – Persoonlijke kleurindeling

### Toegevoegd
- Persoonlijke kleurindeling per gebruiker (Prussian, Raspberry, Dusk, Peach, Linen) in het gebruikersmenu; alle opties volgen de kleurgebruikregels uit het brandbook en werken in licht en donker.
- Vaste dienstkleuren voor gezamenlijke onderdelen: social & advertising = roze, web, AI & performance = blauw, content & branding = oranje; werkplekken hebben een vaste dienst (`domain`).
- End-to-end controle dat dienstkleuren gelijk blijven bij een andere kleurindeling.

## [0.3.0] – 2026-12-01 – Fase 1 afgerond, huisstijl doorgevoerd

### Toegevoegd
- Huisstijl volgens het brandbook: kleuren, kleurgebruik, woordmerk (vector), beeldmerk, patroon en "stijlelement"-vorm (`rounded-leaf`).
- Merkbanner op het dashboard, gemerkte 404-pagina en "gepland"-pagina, favicon en app-icoon.
- Vakgebiedkleuren als labels (social & advertising, web & performance, content & branding).
- Tabblad "Huisstijl" op `/ontwerp`; documentatie in `docs/HUISSTIJL.md`.

### Gewijzigd
- Officieel merkpatroon uit het brandbook (dichte gekantelde d's), toon-op-toon.
- Zoekfunctie: resultaten zijn echte links; Enter opent altijd het juiste resultaat.
- Route voor geplande onderdelen: `[module]` in plaats van catch-all.
- Hoofdmenu vereenvoudigd: max. ~10 hoofdonderdelen, standaard alleen werkende onderdelen; subonderdelen binnen hun hoofdonderdeel.
- Sidebar in Prussian Blue, rustige opmaak met logoblok.
- Lettertype Lufga (lokaal), met Outfit als terugvaloptie.
- Grafiekpalet gebaseerd op de merkkleuren (gevalideerd, licht en donker).
- Zoekresultaten: treffers in de naam eerst.
- Fase 1 gemarkeerd als afgerond in de roadmap.

## [0.2.0] – 2026-12-01 – Fase 1 bijgewerkt naar masterplan v2

### Toegevoegd
- Masterplan v2 (20 fases) als vaste bron; v1 gearchiveerd.
- Menu-indeling volgens masterplan v2 §33, met inklapbare secties en optie om geplande modules te verbergen.
- Bovenbalk: snelle acties ("Nieuw"), meldingencentrum, gebruikersmenu met persoonlijke voorkeuren (thema, geplande modules).
- Designsysteem uitgebreid: dropdown, modal, zijpaneel, tabbladen, tooltip, zoekveld, filters, gesegmenteerde keuze, schakelaar, checkbox, avatar, voortgang, dashboardwidget, lijn-/staafgrafiek en sparkline (CVD-gevalideerd palet, tabelweergave).
- Ontwerppagina `/ontwerp` (alleen ontwikkel/test, fictieve gegevens) met ontwerpen voor dashboard, klantkaart, tabel & filters, formulier (losse uren) en projectpagina.

### Gewijzigd
- Thema-instelling verplaatst naar het gebruikersmenu.
- Faseverwijzingen in documentatie en interface aangepast aan 20 fases.

### Opgelost
- Dialogen kregen een toegankelijke naam (schermlezers).

## [0.1.0] – 2026-12-01 – Fase 1: technisch fundament

### Toegevoegd
- Next.js 15 + TypeScript + PostgreSQL/Prisma-fundament met migratie `fundament`.
- Designsysteem (tokens licht/donker, componenten) en applicatieshell met inklapbare sidebar, mobiel menu, zoekfunctie (Ctrl/⌘ K) en themawissel.
- Moduleregister met alle modules uit het masterplan; geplande modules tonen hun fase.
- Tools-sectie in het menu met beheer in Instellingen; qr.deleomedia.nl toegevoegd.
- Instellingen: bedrijfsgegevens en standaarden, met validatie en wijzigingshistorie.
- Append-only auditlog (databasetrigger), soft delete voor tools.
- Nederlandse opmaak (EUR in centen excl. btw, Europe/Amsterdam), foutpagina's, laadstatussen, echte 404's, `/api/health`.
- Documentatie: samengevoegd masterplan (incl. losse uren → Arshed, Tools, klantrapportages), architectuur, fase-rapport.
- Unit-tests en Playwright-rooktest.
