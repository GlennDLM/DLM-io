# Overzicht per fase

Wat er per fase is gebouwd, in het kort. De volledige verslagen staan in `docs/fases/FASE-xx.md`, de wijzigingen per versie in `CHANGELOG.md`.

In de Workspace zelf staat hetzelfde overzicht onder **Fases** (onderaan het menu, `/fases`): per fase wat er is gebouwd en een link naar waar je het vindt. De gegevens staan in `src/lib/phase-log.ts`; bij iedere nieuwe fase komt daar een blok bij, samen met dit bestand en het faseverslag.

| Fase | Onderwerp | Versie | Status |
|---|---|---|---|
| 1 | Technisch fundament en designsysteem | 0.1.0–0.5.0 | Live |
| 2 | Authenticatie, rollen en rechten | 0.6.0 | Live |
| 3 | Medewerkers en persoonlijke dashboards | 0.7.0 | Live |
| 4 | CRM en klantdossiers | 0.8.0–0.8.1 | Live |
| 5 | Takenmanagement en communicatie | 0.9.0 | Live |
| 6 | Projectmanagement | 0.10.0 | Live |
| 7 | Planning, urenregistratie en losse uren | 0.11.0 | Live |
| 8 | Tools-omgeving en transfertool | 0.12.0 | Live |
| 9 | Diensten, sales en offertes | 0.13.0 | Live |
| 10 | Contracten en klantonboarding | 0.14.0 | Live |
| 11 | Rapportagebouwer | 0.15.0 | Live |
| 12A | Werkplek Webdesign | 0.16.0 | Live |
| 12B | Hosting en domeinbeheer | 0.17.0 | Gebouwd (wacht op livegang) |
| 12C–20 | Overige werkplekken, financiën en verder | – | Gepland (zie `docs/MASTERPLAN.md`) |

## Fase 1 – Technisch fundament en designsysteem
- **Basis:** Next.js, TypeScript, PostgreSQL met Prisma; Nederlandse opmaak (euro excl. btw, Europe/Amsterdam).
- **Huisstijl:** kleuren, woordmerk, beeldmerk en patroon uit het brandbook; lettertype Lufga; licht en donker thema.
- **Dienstkleuren:** social & advertising roze, web blauw, content oranje. Persoonlijke kleurindeling per gebruiker.
- **Applicatieshell:** inklapbaar menu (klein, alleen werkende onderdelen), bovenbalk met + Nieuw, meldingen en gebruikersmenu, zoeken met Ctrl+K.
- **Componenten** (formulieren, tabellen, modals, grafieken) en ontwerppagina `/ontwerp`.
- **Instellingen:** bedrijfsgegevens met wijzigingshistorie; auditlog dat niet te bewerken is.
- **Online:** automatische deploy via Vercel (Frankfurt) met Neon-database.

## Fase 2 – Authenticatie, rollen en rechten
- **Inloggen** met tweestapsverificatie, uitnodigingen (geen openbare registratie), wachtwoordherstel, eerste installatie.
- **Beveiliging:** sessies met gehashte tokens, vergrendeling na 5 foute pogingen, Argon2id-wachtwoorden, versleutelde 2FA-sleutels.
- **Rechtenmodel:** per onderdeel, handeling en bereik (alles, vakgebied, team, toegewezen, eigen). 8 standaardrollen en eigen rollen.
- **Server-side controle** op iedere pagina en actie (zonder recht: 404).
- **Beheer:** Gebruikers, Rollen & rechten, Beveiliging, Logboek en Prullenbak.

## Fase 3 – Medewerkers en persoonlijke dashboards
- **Medewerkersprofielen:** functie, afdeling, vakgebieden, begeleider, contracturen, werkdagen; profielfoto's.
- **Team:** overzicht en profielpagina's; medewerkers voorbereiden en uitnodigen.
- **Geen leidinggevenden:** gelijkwaardige cultuur, zeggenschap via rollen en rechten.
- **Organisatie:** afdelingen en vakgebieden (met dienstkleur).
- **Persoonlijk dashboard** met widgets die je kunt verplaatsen en verbergen; voorkeuren per gebruiker in de database.

## Fase 4 – CRM en klantdossiers
- **Klantenoverzicht** met zoeken, filters en paginering; CSV-import (zonder dubbelen) en -export.
- **Klantkaart** met tabbladen: bedrijfsgegevens, contactpersonen (met rollen en bevoegdheden), communicatie, historie, vestigingen en websites.
- **Klantgezondheid:** score met reden plus feitelijke signalen.
- **Team bij de klant:** per teamlid vakgebieden en/of rol.
- **Rechten per bereik** overal toegepast; Ctrl+K doorzoekt klanten en contactpersonen.

## Fase 5 – Takenmanagement en communicatie
- **Mijn werk:** eigen taken per deadline, ter controle, recente meldingen.
- **Taken:** lijst en kanbanbord, 10 statussen, subtaken, checklist, reacties met @vermeldingen, terugkerende taken.
- **Toewijzen en goedkeuren** alleen met het juiste recht.
- **Meldingen:** bel met teller, meldingenpagina, e-mailvoorkeuren per soort.

## Fase 6 – Projectmanagement
- **Projecten** met fases, mijlpalen, opleveringen (revisies en akkoord), voortgang, urenbudget en projectbudget (afgeschermd).
- **Projecttemplates:** de 8 uit het masterplan, en zelf te maken.
- **Afhankelijkheden:** wie wacht op wie, met blokkade bij afronden en kringdetectie.
- **Samenwerking** tussen vakgebieden; tabblad Projecten op de klantkaart.

## Fase 7 – Planning, urenregistratie en losse uren
- **Urenregistratie:** timer, handmatig boeken, overzicht per dag/week/maand, goedkeuren en afkeuren.
- **Losse uren en meerwerk:** indienen, verwerken door Arshed, correcties met historie; medewerkers zien geen bedragen.
- **Facturatievoorbereiding:** facturatieverzoeken per klant en maand, uren nooit dubbel gefactureerd.
- **Tarieven:** centraal en per klant.
- **Agenda** (persoonlijk, team, bedrijf) en **teamplanning** met capaciteit per medewerker en vakgebied.

## Fase 8 – Tools-omgeving en transfertool
- **Tools:** overzicht met categorieën, zoeken en persoonlijke favorieten; zichtbaarheid per rol en vakgebied.
- **Interne tools:** UTM-generator, SEO-preview, wachtwoordgenerator.
- **Transfertool:** grote bestanden rechtstreeks naar S3/R2, wachtwoord, verloopdatum, publieke downloadpagina, downloadlog, intrekken, automatisch opruimen en opslaglimieten.

## Fase 9 – Diensten, sales en offertes
- **Dienstenbibliotheek** met prijzen, staffels, frequentie, btw, geschatte uren en projecttemplate (zelf te vullen; geen verzonnen prijzen).
- **Leads en kansen** bij bestaande klanten, met historie en opvolging.
- **Salespipeline** met aanpasbare fases en (gewogen) waarde.
- **Omzetten** van lead naar klant zonder dubbel dossier.
- **Offertebouwer** met live totalen, optionele regels, interne goedkeuring, bevroren versies en historie.
- **PDF in de huisstijl** en **digitale acceptatie** door de klant via een publieke link.
- **Project aanmaken** vanuit een geaccepteerde offerte; tabblad Sales op de klantkaart.

## Fase 10 – Contracten en klantonboarding
- **Contracten** met diensten, looptijd, opzegtermijn, stilzwijgende verlenging, inbegrepen uren, meerwerktarief, deliverables en ondertekende documenten.
- **Opzeggen** met automatisch berekende einddatum; verlengen en beëindigen.
- **Automatisch en nooit dubbel:** terugkerend werk als taak, maandelijks facturatieverzoek, verlengingssignaal; alles gelogd.
- **Urengebruik** tegenover de inbegrepen uren, met meerwerk.
- **Klantonboarding** met templates per dienst, statussen per onderdeel en blokkades op het project.
- **Intakepagina** voor de klant (zonder account; geen wachtwoorden).
- **Overdragen naar uitvoering:** contract, project en onboarding vanuit een geaccepteerde offerte.

## Fase 12A – Werkplek Webdesign
- **Werkplekken:** nieuw menuonderdeel met een overzicht per vakgebied; Webdesign werkt, de andere werkplekken tonen in welke subfase ze komen.
- **Websites:** bouwt voort op de websites op de klantkaart (geen dubbele gegevens). Status van gepland tot live/offline, platform, staging, project, verantwoordelijke, labels.
- **Briefing:** doel, doelgroep, uitstraling, voorbeelden, functionaliteiten, content en afspraken; definitief maken zet de status door naar Ontwerp.
- **Sitemap:** pagina's in maximaal drie niveaus met status per pagina; de voortgang volgt daaruit. Lijst plakken met inspringing.
- **Onderhoud:** maandelijks/per kwartaal/jaarlijks, checklist per beurt, historie, automatische taak een week vooraf.
- **Portfolio:** websites met schermafbeelding en korte tekst.
- **Rechten:** nieuwe module `webdesign` met bereik; wachtwoorden worden nooit opgeslagen.

## Fase 12B – Hosting en domeinbeheer
- **Inventaris:** hosting, domeinen, e-mail, licenties en overige posten per klant of intern, met leverancier, pakket, verlengdatum en koppeling aan website of hostingpakket.
- **Verlengingen:** kalender, verlenging vastleggen met facturatieverzoek, opzeggen tot de verlengdatum.
- **Automatisch:** herinneringstaak vooraf, automatisch verlengen (optioneel met facturatieverzoek), dagelijkse SSL- en bereikbaarheidscontrole met melding.
- **Geld:** verkoop, inkoop en marge per post en per klant (per maand omgerekend); inkoop en marge alleen met financiële rechten.
- **Import:** bestaande domeinenlijst via CSV.
- **Rechten:** nieuwe module `hosting` met bereik; inloggegevens worden nooit opgeslagen.
