# MASTERPLAN – DE LEO MEDIA CRM & DASHBOARD

> **Versie 2 – 1 december 2026.** Dit is de vaste bron voor alle fases (20 fases). Versie 1 (18 fases) staat ter referentie in `docs/archief-masterplan-v1.md`. Voortgang per fase: `docs/fases/` en `CHANGELOG.md`.
>
> **Vastgelegde besluiten bij versie 2**
> - Rianne Schaper: basisrol *Medewerker* + aanvullende rol *Teamlead marketing* (§3).
> - Technische stack gekozen in fase 1: zie `docs/ARCHITECTUUR.md`.
> - Fase 1 akkoord gegeven op 1 december 2026.
> - Huisstijl volgens het brandbook doorgevoerd (kleuren, kleurgebruik, woordmerk, beeldmerk, vormen, Lufga met terugvaloptie): zie `docs/HUISSTIJL.md`.
> - Transfertool (§19.2) wordt gebouwd op **transfer.deleomedia.nl** (fase 8).
> - Code-repository: GitHub `GlennDLM/DLM-io`.
> - **Kleuren:** iedere gebruiker kiest een eigen kleurindeling voor de persoonlijke interface. Gezamenlijke, dienstgebonden onderdelen houden altijd de dienstkleur: social & advertising = roze, web, AI & performance = blauw, content & branding = oranje (`docs/HUISSTIJL.md`).
> - **Hoofdmenu bewust klein (besluit 1 december 2026):** maximaal ~10 hoofdonderdelen (Dashboard, Mijn werk, Klanten, Sales, Projecten, Planning & uren, Werkplekken, Rapportages, Financiën, Team), met Tools en Instellingen apart. De volledige structuur uit §33 zit hieronder als subonderdelen of tabbladen. Standaard toont het menu alleen wat werkt.

## 1. Algemene opdracht

Ik wil vanaf scratch een uitgebreid CRM-, dashboard- en bedrijfsmanagementsysteem ontwikkelen voor mijn bedrijf De Leo Media.

Het systeem moet uiteindelijk één centrale digitale werkomgeving worden waarin alle medewerkers hun dagelijkse werkzaamheden kunnen uitvoeren en waarin de directie volledig inzicht heeft in de bedrijfsvoering.

Het moet meer worden dan alleen een CRM-systeem. Het wordt een combinatie van een CRM, projectmanagementsysteem, personeelsomgeving, marketingplatform, rapportagetool, klantportaal en interne gereedschapskist.

Het systeem brengt onder andere de volgende onderdelen samen:

- Klantenbeheer
- Sales en leads
- Offertes
- Contracten en abonnementen
- Projectmanagement
- Takenmanagement
- Personeelsplanning
- Urenregistratie
- Losse uren en meerwerk
- Facturatie
- Financiële inzichten
- Marketingmanagement
- Contentplanning
- Advertising
- Websitebeheer
- Hosting- en domeinbeheer
- Fotografie en video
- Grafische vormgeving
- Dronewerkzaamheden
- Bestandsbeheer
- Klantcommunicatie
- Klantrapportages
- Klantportaal
- Personeelsbeheer
- Interne kennisbank
- Interne tools
- AI-functionaliteiten
- Automatiseringen
- Externe koppelingen

De applicatie moet volledig Nederlandstalig zijn, standaard werken met bedragen in euro's exclusief btw en gebruikmaken van Nederlandse datum- en tijdnotaties.

De werktitel van het systeem is **De Leo Media Workspace**.

Het systeem wordt volledig gefaseerd ontwikkeld. Iedere fase moet functioneel, visueel afgewerkt, getest en uitbreidbaar worden opgeleverd voordat de volgende fase wordt gestart.

---

# 2. Vormgeving en gebruikerservaring

De vormgeving moet vanaf de allereerste ontwikkelfase worden meegenomen. Er wordt niet eerst een technisch systeem gebouwd dat pas later een professionele uitstraling krijgt.

Vanaf fase 1 moet de applicatie aanvoelen als een hoogwaardige, moderne SaaS-bedrijfsapplicatie.

## 2.1 Visuele uitstraling

De uitstraling moet aansluiten bij De Leo Media en de bestaande huisstijl van het bedrijf.

Uitgangspunten:

- Modern en professioneel.
- Rustige vormgeving.
- Minimalistisch, maar niet kaal.
- Duidelijke visuele hiërarchie.
- Voldoende witruimte.
- Consistent gebruik van kleuren.
- Professionele typografie.
- Overzichtelijke tabellen.
- Functionele iconen.
- Subtiele schaduwen en borders.
- Geen overmatig gebruik van afgeronde kaarten.
- Geen onnodige gradients.
- Geen overdreven animaties.
- Geen generieke AI-uitstraling.
- Geen standaard WordPress-dashboarduitstraling.

Gebruik professionele applicaties zoals Linear, Attio, HubSpot, Notion en ClickUp als inspiratie voor gebruiksvriendelijkheid en structuur, zonder deze letterlijk te kopiëren.

De definitieve huisstijl wordt centraal vastgelegd, zodat alle toekomstige modules dezelfde styling gebruiken.

## 2.2 Centraal designsysteem

Ontwikkel vanaf het begin een centraal designsysteem met:

- Primaire en secundaire kleuren.
- Achtergrondkleuren.
- Typografie.
- Knoppen en knopvarianten.
- Formuliervelden.
- Dropdowns.
- Selectievelden.
- Tabellen.
- Statuslabels.
- Meldingen.
- Modals.
- Zijpanelen.
- Tabbladen.
- Dashboardwidgets.
- Grafieken.
- Filters.
- Zoekvelden.
- Lege toestanden.
- Laadstatussen.
- Foutmeldingen.
- Bevestigingsvensters.
- Tooltips.
- Responsive componenten.

Nieuwe modules maken uitsluitend gebruik van deze centrale componenten, tenzij er een goede reden is om het designsysteem uit te breiden.

## 2.3 Algemene applicatiestructuur

De applicatie krijgt:

- Een vaste, inklapbare sidebar.
- Een compacte bovenbalk.
- Een universele zoekfunctie.
- Een notificatiecentrum.
- Een persoonlijk gebruikersmenu.
- Een knop voor snelle acties.
- Breadcrumbs.
- Persoonlijke dashboards.
- Instelbare dashboardwidgets.
- Ondersteuning voor desktop, tablet en mobiel.
- Een lichte en donkere modus.
- Instellingen voor persoonlijke voorkeuren.

De interface moet rekening houden met de gebruikersrol en het vakgebied. Gebruikers zien geen menuonderdelen waarvoor zij geen toegang hebben.

---

# 3. Bedrijfsstructuur

Het systeem wordt ingericht voor de huidige bedrijfsstructuur van De Leo Media, maar moet eenvoudig kunnen meegroeien met toekomstige medewerkers.

| Naam | Functie | Gebruikersrol |
|---|---|---|
| Serena de Leo | Eigenaresse | Super admin |
| Arshed al Sawad | Mede-eigenaar & dronepiloot | Super admin |
| Glenn Mulder | Webdesigner & AI-specialist | Admin |
| Rianne Schaper | Online marketeer & fotograaf | Medewerker + teamlead marketing |
| Remke Huisman | Online marketeer | Medewerker |
| Isabel Redelaar | Grafisch vormgever | Medewerker |
| Julia Bolk | Content creator | Medewerker |
| Isa van der Laan | Content creator | Medewerker |
| Dean Vermaas | Advertising specialist | Medewerker |
| Toekomstige medewerkers | Flexibel | Instelbaar |
| Stagiairs | Flexibel | Stagiair |
| Freelancers | Flexibel | Externe gebruiker |

Functies, gebruikersrollen, afdelingen en vakgebieden moeten afzonderlijk van elkaar worden beheerd.

Een webdesigner hoeft bijvoorbeeld niet automatisch administrator te zijn. Een medewerker kan meerdere vakgebieden hebben en tijdelijk aanvullende bevoegdheden krijgen.

## 3.1 Afdelingen en vakgebieden

Het systeem moet minimaal de volgende vakgebieden ondersteunen:

- Directie en bedrijfsvoering
- Sales en accountmanagement
- Webdesign en development
- Hosting en technisch beheer
- SEO en GEO
- Online marketing
- Social media
- Contentcreatie
- Fotografie
- Videografie
- Grafische vormgeving
- Advertising
- Drone
- AI en automatisering
- Administratie en financiën

Nieuwe vakgebieden en afdelingen moeten via de instellingen kunnen worden toegevoegd.

---

# 4. Rollen en toegangsrechten

## 4.1 Super admin

De super admin heeft volledige toegang tot alle onderdelen van het systeem.

Bevoegdheden:

- Alle klanten en projecten beheren.
- Alle medewerkers beheren.
- Financiële informatie bekijken.
- Vertrouwelijke personeelsinformatie beheren.
- Gebruikersrollen aanmaken en aanpassen.
- Systeeminstellingen beheren.
- Externe koppelingen configureren.
- API-sleutels en integraties beheren.
- Automatiseringen beheren.
- Beveiligingsinstellingen aanpassen.
- Back-ups beheren.
- Auditlogs bekijken.
- Verwijderde gegevens herstellen.
- Gegevens definitief verwijderen binnen de geldende bewaartermijnen.
- Andere super admins aanmaken en beheren.

Alleen een super admin mag een andere super admin aanmaken, aanpassen of verwijderen.

Het laatste actieve super-adminaccount mag niet verwijderd of gedeactiveerd worden.

Ook een super admin mag beveiligingslogs niet ongemerkt aanpassen of wissen.

## 4.2 Admin

Een admin kan vrijwel alle operationele bedrijfsprocessen beheren.

Toegang tot:

- Klanten
- Sales
- Offertes
- Contracten
- Projecten
- Taken
- Planning
- Urenregistratie
- Facturatie
- Omzet
- Medewerkersbeheer
- Rapportages
- Operationele systeeminstellingen
- Bedrijfsprocessen
- Projecttemplates
- Tools

Een admin kan niet:

- Super admins aanpassen of verwijderen.
- Beveiligingsinstellingen wijzigen.
- API-sleutels en gevoelige systeemkoppelingen beheren.
- Betaalmethoden van het systeem wijzigen.
- Gegevens definitief verwijderen.
- Beveiligingslogs wissen.
- Rechten toekennen die hoger zijn dan de eigen rechten.
- Vertrouwelijke salaris- en personeelsgegevens bekijken zonder aanvullende bevoegdheid.

## 4.3 Teamlead

Een teamlead beheert de werkzaamheden binnen een toegewezen team of vakgebied.

Bevoegdheden:

- Taken verdelen.
- Medewerkers inplannen.
- Projectvoortgang bewaken.
- Werkdruk en capaciteit bekijken.
- Uren controleren en goedkeuren.
- Opleveringen controleren.
- Rapportages goedkeuren.
- Interne feedback geven.
- Projectbudgetten bekijken waarvoor toestemming bestaat.
- Stagiairs begeleiden.

Een teamlead heeft standaard geen toegang tot de totale bedrijfsomzet, salarissen en algemene financiële bedrijfsinformatie.

## 4.4 Projectleider

Een projectleider beheert één of meerdere toegewezen projecten, onafhankelijk van de afdeling waarin deze persoon werkt.

De projectleider kan betrokken medewerkers aansturen, taken toewijzen, deadlines aanpassen, voortgang bewaken, projectbudgetten controleren en opleveringen goedkeuren.

## 4.5 Financieel beheerder

Een aanvullende rol voor medewerkers die verantwoordelijk zijn voor financiële administratie.

Toegang kan worden verleend tot:

- Facturatieverzoeken
- Losse uren
- Meerwerk
- Facturen
- Contractbedragen
- Betaalstatussen
- Inkoopkosten
- Financiële rapportages

Deze rol krijgt niet automatisch toegang tot technisch systeembeheer.

## 4.6 Medewerker

Een medewerker heeft toegang tot de eigen werkzaamheden en relevante klantdossiers.

De medewerker ziet:

- Eigen dashboard.
- Eigen taken.
- Toegewezen projecten.
- Relevante klanten.
- Persoonlijke agenda.
- Eigen urenregistratie.
- Relevante bestanden.
- Eigen vakgebied-werkplekken.
- Interne tools.
- Kennisbank.
- Interne communicatie.

Een medewerker ziet standaard geen bedrijfsomzet, salarissen, winstmarges en contractbedragen.

Specifieke rechten kunnen worden toegevoegd, bijvoorbeeld toegang tot advertentiebudgetten of drukwerkkosten.

## 4.7 Stagiair

Een stagiair heeft beperkte toegang.

Functionaliteiten:

- Toegewezen taken.
- Toegewezen projecten.
- Relevante projectinformatie.
- Eigen urenregistratie.
- Leerdoelen.
- Stageopdrachten.
- Feedback van de begeleider.
- Evaluatiemomenten.
- Interne handleidingen.

Alle klantgerichte werkzaamheden moeten eerst worden gecontroleerd door een aangewezen begeleider.

Een stagiair heeft geen toegang tot financiële gegevens of klantdossiers buiten de toegewezen werkzaamheden.

Het account heeft een startdatum en einddatum. Na afloop van de stageperiode wordt de toegang automatisch geblokkeerd. Historische werkzaamheden blijven bewaard.

## 4.8 Freelancer of externe gebruiker

Een externe gebruiker krijgt tijdelijke toegang tot specifiek toegewezen projecten, taken en bestanden.

Er is geen toegang tot andere klantdossiers, bedrijfsinformatie of interne communicatie buiten de toegewezen werkzaamheden.

## 4.9 Klant

Een klant krijgt toegang tot een beveiligd klantportaal.

De klant ziet uitsluitend eigen, voor de klant vrijgegeven informatie:

- Projecten
- Projectvoortgang
- Opleveringen
- Goedkeuringsverzoeken
- Contentplanning
- Rapportages
- Facturen
- Supportverzoeken
- Bestanden
- Onboardingchecklists

Klanten kunnen feedback geven, werk goedkeuren, informatie aanleveren en nieuwe verzoeken indienen.

## 4.10 Dynamisch rechtenbeheer

Rechten worden per module en functionaliteit ingesteld.

Mogelijke bevoegdheden:

- Bekijken
- Aanmaken
- Bewerken
- Verwijderen
- Herstellen
- Exporteren
- Toewijzen
- Goedkeuren
- Publiceren
- Financiële informatie bekijken
- Vertrouwelijke informatie bekijken

Daarnaast moet ingesteld kunnen worden op welk niveau een bevoegdheid geldt:

- Alleen eigen gegevens.
- Alleen toegewezen gegevens.
- Eigen team.
- Eigen vakgebied.
- Specifieke klanten.
- Specifieke projecten.
- Volledige organisatie.

Nieuwe gebruikersrollen moeten via het systeem kunnen worden aangemaakt zonder dat hiervoor nieuwe code nodig is.

Alle toegangsrechten worden zowel in de interface als aan de serverkant gecontroleerd.

---

# 5. Medewerkersbeheer

Via Team → Medewerker toevoegen kan een nieuwe medewerker worden aangemaakt.

Hierbij worden minimaal de volgende gegevens ingevuld:

- Voornaam en achternaam
- Zakelijk e-mailadres
- Telefoonnummer
- Profielfoto
- Functie
- Gebruikersrol
- Afdeling
- Vakgebied of vakgebieden
- ~~Leidinggevende~~ (vervallen december 2026: geen hiërarchie, zeggenschap via rollen en rechten)
- Eventuele begeleider
- Contracturen per week
- Werkdagen
- Startdatum
- Einddatum indien van toepassing
- Accountstatus
- Aanvullende rechten

Na het toevoegen ontvangt de medewerker een beveiligde uitnodiging per e-mail.

Er is geen openbare registratie mogelijk.

Bij uitdiensttreding wordt het account gedeactiveerd en kunnen openstaande werkzaamheden worden overgedragen aan een andere medewerker.

---

# 6. Persoonlijke dashboards

Iedere medewerker krijgt een persoonlijk dashboard dat wordt samengesteld op basis van functie, vakgebied, toegangsrechten en toegewezen werkzaamheden.

## 6.1 Algemene dashboardonderdelen

Iedere medewerker ziet minimaal:

- Persoonlijke begroeting.
- Taken van vandaag.
- Taken deze week.
- Openstaande werkzaamheden.
- Deadlines.
- Achterstallige taken.
- Afspraken.
- Recente meldingen.
- Openstaande goedkeuringen.
- Persoonlijke urenregistratie.
- Recent bezochte klantdossiers.
- Snelle acties.
- Persoonlijke notities.

Dashboardwidgets kunnen worden verplaatst, verborgen en opnieuw toegevoegd.

## 6.2 Serena de Leo – Directie

Serena krijgt een uitgebreid managementdashboard.

Belangrijke onderdelen:

- Totale omzet per maand, kwartaal en jaar.
- Omzetontwikkeling.
- Omzetprognoses.
- Terugkerende maandelijkse omzet.
- Jaarwaarde van contracten.
- Nieuwe klanten.
- Verloren klanten.
- Actieve klanten.
- Openstaande offertes.
- Salespipeline.
- Verwachte verkoopwaarde.
- Openstaande facturen.
- Winstgevendheid per klant.
- Winstgevendheid per project.
- Winstgevendheid per vakgebied.
- Personeelsbezetting.
- Beschikbare capaciteit.
- Projecten die achterlopen.
- Klanten die extra aandacht nodig hebben.
- Contracten die binnenkort aflopen.
- Bedrijfsdoelstellingen.
- Offertes en uitgaven die goedkeuring nodig hebben.
- Klanttevredenheid.

Serena kan vanuit haar dashboard doorklikken naar de achterliggende gegevens.

## 6.3 Arshed al Sawad – Directie, administratie en drone

Arshed krijgt toegang tot het managementdashboard, aangevuld met een persoonlijke administratieve en dronegerichte werkplek.

Administratieve onderdelen:

- Nieuwe losse uren van medewerkers.
- Meerwerk bij bestaande klanten.
- Uren die gecontroleerd moeten worden.
- Nog te factureren werkzaamheden.
- Openstaande facturatieverzoeken.
- Goedgekeurde uren.
- Afgekeurde uren.
- Uren die binnen een bestaand contract vallen.
- Uren die afzonderlijk gefactureerd moeten worden.
- Projectkosten.
- Inkoopkosten.
- Financiële bedrijfsinformatie.

Dronegerelateerde onderdelen:

- Geplande droneopdrachten.
- Vluchtplanning.
- Opnamelocaties.
- Weersinformatie.
- Luchtruimcontroles.
- Vergunningen en toestemmingen.
- Klantbriefings.
- Shotlists.
- Apparatuurbeheer.
- Accuregistratie.
- Onderhoud van apparatuur.
- Vluchtlogboeken.
- Opleveringen.
- Foto- en videobestanden.
- Overdracht aan andere medewerkers.

Het systeem ondersteunt de voorbereiding van dronevluchten, maar vervangt geen officiële controles en geeft niet zelfstandig toestemming voor een vlucht.

## 6.4 Glenn Mulder – Webdesign, AI en technisch beheer

Glenn krijgt een uitgebreide technische werkplek.

Onderdelen:

- Actieve websiteprojecten.
- Websitebriefings.
- Websiteplanning.
- WordPress-websites.
- Elementor-projecten.
- Webshops.
- Landingspagina's.
- Websiteonderhoud.
- Hostingpakketten.
- Domeinnamen.
- E-maildiensten.
- Hostingproviders.
- Inkoop- en verkoopprijzen.
- Domeinverlengingen.
- SSL-certificaten.
- Website-uptime.
- Plugin- en themalicenties.
- DNS-beheerregistratie.
- Technische klantdocumentatie.
- Websitewijzigingen.
- Supporttickets.
- SEO- en GEO-audits.
- Technische controles.
- AI-tools.
- Promptbibliotheek.
- Interne automatiseringen.
- Commerciële verbeterkansen bij bestaande klanten.

Vanuit het dashboard moet direct zichtbaar zijn welke websites in ontwikkeling zijn, welke klantfeedback nodig hebben, welke bijna live gaan en welke technisch onderhoud nodig hebben.

Als admin heeft Glenn daarnaast toegang tot het operationele beheer van het CRM.

## 6.5 Rianne Schaper – Online marketing en fotografie

Rianne krijgt een gecombineerde marketing-, fotografie- en teamleadwerkplek.

Onderdelen:

- Marketingcampagnes.
- Marketingstrategieën.
- Maandelijkse klantplanningen.
- Teamplanning.
- Taken verdelen.
- Werkdruk van het marketingteam.
- Fotografieaanvragen.
- Shootplanning.
- Shootbriefings.
- Shotlists.
- Opnamelocaties.
- Beeldbanken.
- Fotoselecties.
- Nabewerking.
- Opleveringen.
- Marketingrapportages.
- Rapportages controleren.
- Klantfeedback.
- Terugkerende marketingwerkzaamheden.

Rianne kan werkzaamheden uitzetten bij Remke, Julia, Isa en andere betrokken medewerkers, afhankelijk van haar toegewezen bevoegdheden.

## 6.6 Remke Huisman – Online marketing

Remke krijgt een persoonlijke online-marketingwerkplek.

Onderdelen:

- SEO-werkzaamheden.
- GEO-werkzaamheden.
- Zoekwoordenonderzoek.
- Contentoptimalisatie.
- Concurrentieonderzoek.
- Google Bedrijfsprofielen.
- Socialmediastrategieën.
- Marketingcampagnes.
- Maandelijkse klanttaken.
- Websiteanalyses.
- Klantdoelstellingen.
- Rapportages.
- Urenregistratie.
- Commerciële kansen.
- Voortgang per marketingklant.

## 6.7 Isabel Redelaar – Grafische vormgeving

Isabel krijgt een werkplek voor creatieve en grafische opdrachten.

Onderdelen:

- Nieuwe ontwerpopdrachten.
- Briefings.
- Logo's.
- Huisstijlen.
- Visitekaartjes.
- Flyers.
- Brochures.
- Socialmediavormgeving.
- Advertentiecreatives.
- Drukwerk.
- Ontwerpversies.
- Revisies.
- Proefdrukken.
- Klantgoedkeuringen.
- Drukwerkspecificaties.
- Drukwerkbestellingen.
- Leveranciers.
- Levertijden.
- Definitieve bestanden.
- Bronbestanden.
- Huisstijlarchieven per klant.

Isabel moet aanvragen kunnen ontvangen van andere medewerkers, bijvoorbeeld voor een nieuwe advertentiecreative, websitebanner of socialmediacampagne.

## 6.8 Julia Bolk en Isa van der Laan – Contentcreatie

Julia en Isa krijgen dezelfde soort werkplek, maar met persoonlijke klanten, taken en verantwoordelijkheden.

Onderdelen:

- Contentkalender.
- Contentideeën.
- Contentplanning per klant.
- Opnameplanning.
- Scripts.
- Draaiboeken.
- Shotlists.
- Reels.
- Video's.
- Socialmediaposts.
- Carrousels.
- Stories.
- Fotografie voor content.
- Montage.
- Captions.
- Hashtags.
- Interne goedkeuring.
- Klantgoedkeuring.
- Publicatieplanning.
- Gepubliceerde content.
- Contentprestaties.
- Afgesproken versus geleverde content.
- Maandelijkse contentrapportages.

De workflow van een contentitem bestaat bijvoorbeeld uit:

Idee → Concept → Ingepland → Opgenomen → Montage → Interne controle → Klantgoedkeuring → Klaar voor publicatie → Gepubliceerd.

## 6.9 Dean Vermaas – Advertising

Dean krijgt een advertisingwerkplek waarin alle advertentieklanten en campagnes samenkomen.

Onderdelen:

- Google Ads.
- Meta Ads.
- Andere advertentieplatforms.
- Actieve campagnes.
- Campagneplanning.
- Advertentiebudgetten.
- Dagelijkse uitgaven.
- Maandelijkse uitgaven.
- Campagnedoelstellingen.
- Leads.
- Conversies.
- Kosten per lead.
- Kosten per conversie.
- ROAS.
- CTR.
- CPC.
- CPM.
- Advertentiecreatives.
- A/B-tests.
- Optimalisaties.
- Budgetwaarschuwingen.
- Maandrapportages.

Dean moet direct aanvragen kunnen uitzetten bij:

- Isabel voor grafische creatives.
- Julia en Isa voor videocontent.
- Glenn voor landingspagina's en technische tracking.
- Rianne en Remke voor aanvullende marketingwerkzaamheden.

Dean mag toegewezen advertentiebudgetten bekijken en beheren zonder automatisch toegang te krijgen tot de volledige bedrijfsfinanciën.

## 6.10 Stagiairs

Stagiairs krijgen een overzichtelijke, beperkte persoonlijke omgeving.

Hierin staan toegewezen taken, deadlines, leerdoelen, stage-uren, evaluaties, handleidingen, begeleidersfeedback en werkzaamheden die wachten op controle.

---

# 7. CRM en klantbeheer

Het klantdossier wordt het centrale onderdeel van het systeem.

Een klant wordt slechts één keer aangemaakt. Alle diensten, projecten, taken, bestanden, communicatie en financiële gegevens worden aan dit centrale klantdossier gekoppeld.

## 7.1 Algemene klantgegevens

Per klant worden onder andere opgeslagen:

- Bedrijfsnaam
- Logo
- Klantnummer
- Branche
- KvK-nummer
- Btw-nummer
- Adresgegevens
- Website
- Algemeen telefoonnummer
- Algemeen e-mailadres
- Accountmanager
- Betrokken medewerkers
- Startdatum klantrelatie
- Herkomst van de klant
- Klantstatus
- Tags
- Interne opmerkingen

Een klant kan meerdere vestigingen, websites en contactpersonen hebben.

## 7.2 Contactpersonen

Per contactpersoon kunnen naam, functie, telefoonnummer, e-mailadres, verantwoordelijkheden, communicatievoorkeuren en beslissingsbevoegdheid worden geregistreerd.

Maak onderscheid tussen primaire contactpersonen, financiële contactpersonen, marketingcontactpersonen en personen die werk mogen goedkeuren.

## 7.3 Indeling klantkaart

De klantkaart krijgt de volgende dynamische tabbladen:

| Tabblad | Inhoud |
|---|---|
| Overzicht | Algemene samenvatting |
| Bedrijfsgegevens | Bedrijfsinformatie en vestigingen |
| Contactpersonen | Alle betrokken contactpersonen |
| Diensten | Afgenomen dienstverlening |
| Contracten | Afspraken, looptijden en verlengingen |
| Projecten | Lopende en afgeronde projecten |
| Taken | Alle gekoppelde werkzaamheden |
| Planning | Afspraken, deadlines en opnames |
| Uren | Geregistreerde werkzaamheden |
| Websites | Websites en technische gegevens |
| Hosting & domeinen | Hosting, domeinen en licenties |
| Marketing | Strategieën en marketingactiviteiten |
| SEO & GEO | Analyses en optimalisaties |
| Advertising | Campagnes en resultaten |
| Content | Contentkalender en publicaties |
| Fotografie & video | Shoots en beeldmateriaal |
| Vormgeving | Ontwerpen en huisstijl |
| Rapportages | Alle klantgerichte rapportages |
| Communicatie | Gesprekken, e-mails en notities |
| Bestanden | Documenten en beeldbanken |
| Toegangen | Status van externe toegangsrechten |
| Financiën | Omzet, facturen en kosten |
| Kansen | Upsells en commerciële mogelijkheden |
| Historie | Volledig activiteitenlogboek |

Niet-relevante tabbladen kunnen automatisch verborgen worden.

Een klant die uitsluitend hosting afneemt, hoeft bijvoorbeeld geen lege advertising- of contentomgeving te hebben.

## 7.4 Klantgezondheid

Iedere klant krijgt een klantgezondheidsoverzicht.

Mogelijke indicatoren:

- Laatste contactmoment.
- Openstaande verzoeken.
- Achterstallige werkzaamheden.
- Klanttevredenheid.
- Resultaten tegenover doelstellingen.
- Openstaande facturen.
- Contractverlengingen.
- Klachten.
- Recente feedback.
- Commerciële mogelijkheden.

De klantgezondheid kan handmatig worden aangepast en later automatisch worden berekend aan de hand van instelbare criteria.

De onderliggende redenen voor een score moeten altijd zichtbaar zijn.

## 7.5 Klantlogboek

Iedere belangrijke gebeurtenis wordt chronologisch vastgelegd.

Bijvoorbeeld:

- Klant aangemaakt.
- Nieuwe dienst toegevoegd.
- Offerte verstuurd.
- Contract geaccepteerd.
- Telefonisch contact.
- Afspraak ingepland.
- Project gestart.
- Website live gezet.
- Losse uren ingediend.
- Rapportage gedeeld.
- Klantfeedback ontvangen.
- Factuur betaald.
- Dienst opgezegd.

Hierdoor kan iedere bevoegde medewerker snel begrijpen wat er bij een klant speelt.

---

# 8. Sales en leadmanagement

Het systeem krijgt een centrale salesomgeving.

## 8.1 Salespipeline

Standaardfases:

1. Nieuwe lead.
2. Eerste contact.
3. Contact gelegd.
4. Afspraak ingepland.
5. Kennismaking geweest.
6. Offerte in voorbereiding.
7. Offerte verstuurd.
8. Onderhandeling.
9. Akkoord.
10. Verloren of gestopt.

De fases moeten aanpasbaar zijn.

Iedere lead bevat contactinformatie, herkomst, interesse, verantwoordelijke medewerker, verwachte waarde, opvolgdatum, verkoopkans, communicatiehistorie en eventuele offerte.

## 8.2 Commerciële kansen bij bestaande klanten

Ook bij bestaande klanten moeten medewerkers eenvoudig kansen kunnen signaleren.

Bijvoorbeeld:

- Verouderde website.
- Geen actieve SEO-dienstverlening.
- Inactieve socialmediakanalen.
- Ontbrekende bedrijfsfotografie.
- Verouderde huisstijl.
- Mogelijkheid voor advertising.
- Aanvullende landingspagina's.
- Uitbreiding van hosting of onderhoud.
- Nieuwe AI-automatiseringen.

Een commerciële kans wordt toegewezen aan een accountmanager of verantwoordelijke medewerker.

---

# 9. Diensten- en productenbibliotheek

De Leo Media moet zelf alle aangeboden diensten kunnen beheren.

Per dienst worden minimaal vastgelegd:

- Dienstnaam
- Categorie
- Omschrijving
- Verkoopprijs
- Inkoopprijs indien van toepassing
- Btw-tarief
- Geschat aantal uren
- Facturatiefrequentie
- Eenmalig of terugkerend
- Verantwoordelijk vakgebied
- Standaard projecttemplate
- Standaard onboardingtemplate
- Standaard rapportagevorm
- Eventuele voorwaarden

Voorbeelden van diensten zijn websiteontwikkeling, websiteonderhoud, hosting, domeinregistratie, SEO, GEO, socialmediabeheer, advertising, fotografie, videografie, grafische vormgeving, drukwerk, droneopnames en AI-automatisering.

Deze bibliotheek vormt de basis voor offertes, contracten, projecten, taken en facturatie.

---

# 10. Offertebouwer

Het systeem krijgt een professionele offertebouwer in de huisstijl van De Leo Media.

Functionaliteiten:

- Offertes aanmaken voor leads en bestaande klanten.
- Diensten selecteren uit de bibliotheek.
- Eigen offerteregels toevoegen.
- Eenmalige bedragen.
- Maandelijkse bedragen.
- Jaarlijkse bedragen.
- Kortingen.
- Optionele onderdelen.
- Staffels.
- Betaaltermijnen.
- Geldigheidsduur.
- Algemene voorwaarden.
- AI-ondersteuning bij teksten.
- PDF-export.
- Digitale acceptatie.
- Versiebeheer.
- Interne goedkeuringsprocessen.
- Automatische opvolgherinneringen.

Offertes krijgen statussen zoals concept, ter controle, goedgekeurd, verstuurd, bekeken indien betrouwbaar meetbaar, geaccepteerd, afgewezen en verlopen.

Na acceptatie kan het systeem automatisch een klant, contract, project, onboardingtraject, taken en facturatieverzoeken genereren.

Een bestaande klant krijgt geen tweede klantdossier.

De geaccepteerde versie van een offerte blijft bewaard, inclusief bedragen en voorwaarden zoals deze op dat moment golden.

---

# 11. Contracten en abonnementen

Per klant kunnen één of meerdere contracten worden geregistreerd.

Een contract bevat:

- Afgenomen diensten.
- Startdatum.
- Einddatum.
- Contractduur.
- Opzegtermijn.
- Verlengingsdatum.
- Eenmalige bedragen.
- Maandelijkse bedragen.
- Jaarlijkse bedragen.
- Inbegrepen werkzaamheden.
- Inbegrepen uren.
- Afgesproken aantallen deliverables.
- Meerwerktarief.
- Facturatiemomenten.
- Verantwoordelijke medewerker.
- Ondertekende documenten.

Het systeem signaleert contracten die binnenkort verlopen, opgezegd kunnen worden of verlengd moeten worden.

Terugkerende dienstverlening kan automatisch maandelijkse werkzaamheden en facturatieverzoeken genereren.

---

# 12. Projectmanagement

Alle projecten maken gebruik van één centrale projectmodule.

Per vakgebied kunnen eigen projecttemplates worden gemaakt.

## 12.1 Projectgegevens

Een project bevat:

- Projectnaam
- Klant
- Projectnummer
- Projecttype
- Verantwoordelijke projectleider
- Betrokken medewerkers
- Vakgebieden
- Briefing
- Startdatum
- Deadline
- Prioriteit
- Projectstatus
- Projectfases
- Projectbudget
- Urenbudget
- Geregistreerde uren
- Taken
- Mijlpalen
- Bestanden
- Opleveringen
- Feedback
- Revisies
- Afhankelijkheden
- Interne opmerkingen

## 12.2 Projecttemplates

| Projecttype | Voorbeeldworkflow |
|---|---|
| Website | Intake → Ontwerp → Development → Feedback → Livegang |
| Huisstijl | Briefing → Concepten → Revisies → Akkoord → Oplevering |
| Fotografie | Briefing → Planning → Shoot → Nabewerking → Oplevering |
| Content | Idee → Script → Opname → Montage → Akkoord → Publicatie |
| Advertising | Strategie → Creatives → Setup → Live → Optimalisatie |
| Drone | Briefing → Voorbereiding → Opname → Montage → Oplevering |
| SEO | Audit → Strategie → Uitvoering → Meting → Rapportage |
| Drukwerk | Briefing → Ontwerp → Proefdruk → Akkoord → Bestelling → Levering |

Templates moeten zelf kunnen worden aangemaakt en aangepast.

Projecten kunnen meerdere vakgebieden combineren.

Wanneer bijvoorbeeld een websiteproject nieuwe fotografie, een logo en advertentiecampagnes nodig heeft, kunnen alle betrokken medewerkers vanuit hetzelfde project samenwerken.

---

# 13. Takenmanagement

De takenmodule moet geschikt zijn voor alle dagelijkse werkzaamheden.

Beschikbare weergaven:

- Persoonlijke takenlijst.
- Algemene takenlijst.
- Kanban-bord.
- Kalender.
- Projecttaken.
- Klanttaken.
- Teamtaken.
- Terugkerende taken.
- Taken zonder verantwoordelijke.

Iedere taak bevat een titel, omschrijving, klant, project, verantwoordelijke, betrokken medewerkers, prioriteit, deadline, geschatte tijd, geregistreerde tijd, subtaken, checklist, bijlagen, opmerkingen en afhankelijkheden.

Standaardstatussen:

- Nieuw.
- Te doen.
- Ingepland.
- Mee bezig.
- Wacht op collega.
- Wacht op klant.
- Ter controle.
- Goedgekeurd.
- Afgerond.
- Geannuleerd.

Er moet onderscheid gemaakt kunnen worden tussen interne taken, klantwerkzaamheden, contractwerkzaamheden en los te factureren werkzaamheden.

Medewerkers kunnen elkaar rechtstreeks taken toewijzen wanneer zij daarvoor toestemming hebben.

Terugkerende taken moeten bijvoorbeeld iedere week, maand, kwartaal of jaar kunnen worden gegenereerd.

---

# 14. Planning en capaciteit

De planning geeft inzicht in alle werkzaamheden, deadlines en beschikbare personeelscapaciteit.

Functionaliteiten:

- Persoonlijke agenda.
- Bedrijfsagenda.
- Teamagenda.
- Projectplanning.
- Shootplanning.
- Contentplanning.
- Afspraken.
- Deadlines.
- Verlof.
- Afwezigheid.
- Beschikbare uren.
- Geplande uren.
- Werkdruk.
- Overbezetting.
- Beschikbaarheid per medewerker.
- Beschikbaarheid per vakgebied.

De capaciteit wordt berekend aan de hand van contracturen, werkdagen, verlof, afwezigheid en geplande werkzaamheden.

Een teamlead kan zien bij welke medewerker nog ruimte beschikbaar is.

Afspraken en taken kunnen later worden gekoppeld aan Google Agenda of Outlook.

---

# 15. Urenregistratie

Iedere medewerker moet eenvoudig uren kunnen registreren.

Dat kan via:

- Een start- en stoptimer.
- Handmatige ureninvoer.
- Direct vanuit een taak.
- Direct vanuit een project.
- Direct vanuit een klantdossier.
- Een persoonlijk urenoverzicht.

Per urenregistratie wordt opgeslagen:

- Medewerker.
- Datum.
- Klant.
- Project indien van toepassing.
- Taak indien van toepassing.
- Omschrijving werkzaamheden.
- Aantal uren.
- Type werkzaamheden.
- Declarabel of niet-declarabel.
- Contractwerk of los werk.
- Eventuele bijlagen.
- Goedkeuringsstatus.

Medewerkers krijgen inzicht in hun eigen uren per dag, week en maand.

Teamleads krijgen inzicht in de uren van hun eigen team.

De directie krijgt inzicht in de volledige urenregistratie, werkdruk en verhouding tussen geplande en gerealiseerde uren.

---

# 16. Losse uren en meerwerk – workflow voor Arshed

Dit is een belangrijk afzonderlijk onderdeel van het systeem.

Niet alle werkzaamheden vallen binnen een project, abonnement of bestaand contract. Medewerkers voeren regelmatig kleine aanpassingen, aanvullende werkzaamheden of losse opdrachten voor klanten uit.

Deze werkzaamheden moeten eenvoudig geregistreerd kunnen worden en mogen niet vergeten worden bij de facturatie.

## 16.1 Losse uren indienen

Iedere medewerker krijgt een prominente snelle actie: **Losse uren registreren**.

Bij het registreren vult de medewerker in:

- Klant.
- Datum.
- Uitgevoerde werkzaamheden.
- Aantal uren.
- Eventueel project of supportverzoek.
- Reden waarom het losse werkzaamheden betreft.
- Of er vooraf een prijsafspraak is gemaakt.
- Eventuele aanvullende opmerkingen.
- Eventueel bewijs of bijlage.

Ook moet een medewerker interne of nog niet aan een klant gekoppelde losse uren kunnen registreren, zodat deze later correct kunnen worden ingedeeld.

Na het indienen komen alle losse uren automatisch terecht bij Arshed.

## 16.2 Persoonlijke inbox van Arshed

Arshed krijgt een afzonderlijke omgeving met de naam **Losse uren & meerwerk**.

Hier ziet hij:

- Nieuw ingediende losse uren.
- Nog te controleren uren.
- Uren waarvoor informatie ontbreekt.
- Uren per medewerker.
- Uren per klant.
- Uren per maand.
- Goedgekeurde uren.
- Niet-declarabele uren.
- Uren die binnen een contract vallen.
- Nog te factureren uren.
- Reeds gefactureerde uren.
- Totale openstaande facturatiewaarde.

Arshed ontvangt een melding wanneer een medewerker nieuwe losse uren indient.

## 16.3 Verwerken van losse uren

Arshed kan per registratie bepalen:

- Goedkeuren als declarabel.
- Goedkeuren als niet-declarabel.
- Verwerken binnen een bestaand contract.
- Verwerken binnen een bestaand urenbudget.
- Aanvullende informatie opvragen.
- Registratie corrigeren met behoud van wijzigingshistorie.
- Koppelen aan een project.
- Een toepasselijk uurtarief selecteren.
- Een korting toepassen indien toegestaan.
- Bundelen met andere uren van dezelfde klant.
- Doorzetten naar facturatie.
- Afwijzen met een toelichting.

Tarieven worden centraal ingesteld en kunnen per klant of contract afwijken.

## 16.4 Facturatieoverzicht losse uren

Het systeem moet automatisch losse uren kunnen groeperen per klant en facturatieperiode.

Bijvoorbeeld:

**Voorbeeldklant B.V. – December**

| Werkzaamheden | Medewerker | Uren |
|---|---|---:|
| Websiteaanpassing | Glenn | 1,5 |
| Advertentiecreative | Isabel | 0,5 |
| Socialmedia-aanpassing | Remke | 1,0 |
| Totaal | | 3,0 |

Arshed kan deze werkzaamheden afzonderlijk of gebundeld omzetten naar een facturatieverzoek.

Bij verschillende uurtarieven moeten de uren afzonderlijk worden berekend.

## 16.5 Statusflow

Ingediend → Ter beoordeling bij Arshed → Goedgekeurd → Klaar voor facturatie → Gefactureerd → Betaald.

Alternatieve statussen zijn:

- Aanvullende informatie nodig.
- Binnen contract verwerkt.
- Niet-declarabel.
- Afgewezen.

Een urenregistratie mag nooit dubbel gefactureerd kunnen worden.

Goedgekeurde uren blijven gekoppeld aan de uiteindelijke factuur of het facturatieverzoek.

Medewerkers kunnen zien wat de status van hun ingediende uren is, zonder toegang te krijgen tot vertrouwelijke financiële gegevens.

---

# 17. Vakgebied-werkplekken

Iedere discipline krijgt een specifieke werkplek bovenop de algemene CRM-, project- en takenstructuur.

Er worden geen afzonderlijke databases met dubbele klantinformatie gebouwd.

## 17.1 Webdesign en hosting

Functionaliteiten:

- Websiteportfolio.
- Websiteprojecten.
- Websitebriefings.
- Sitemapbeheer.
- Developmentstatus.
- Stagingomgevingen.
- Live websites.
- Hostinginventaris.
- Domeininventaris.
- E-maildiensten.
- SSL-status.
- Uptime.
- Onderhoudschecklists.
- Pluginlicenties.
- Technische support.
- SEO- en GEO-controles.
- Verlengingsdata.
- Hostingkosten.
- Verkoopprijzen.
- Winstgevendheid per hostingklant.

Per domein moet zichtbaar zijn bij welke klant het hoort, waar het wordt gehost, wanneer het verlengd wordt en welke diensten eraan gekoppeld zijn.

Kosten moeten ook per klant gegroepeerd kunnen worden, bijvoorbeeld wanneer een klant meerdere domeinen, websites en e-mailpakketten afneemt.

Gevoelige toegangsgegevens worden niet onbeveiligd in het CRM opgeslagen. Gebruik waar nodig een beveiligde wachtwoordmanager of daarvoor ontworpen geheimenopslag.

## 17.2 SEO, GEO en online marketing

Functionaliteiten:

- SEO-audits.
- GEO-audits.
- Zoekwoorden.
- Zoekwoordposities.
- Technische verbeterpunten.
- Contentoptimalisaties.
- Concurrentieanalyses.
- Google Bedrijfsprofiel.
- Marketingdoelstellingen.
- Strategieën.
- Maandelijkse actieplannen.
- Terugkerende werkzaamheden.
- Resultaatmetingen.
- Rapportages.
- Verbeterkansen.

## 17.3 Advertising

Functionaliteiten:

- Advertentieaccounts.
- Campagnes.
- Campagnestatus.
- Advertentiebudget.
- Werkelijke advertentie-uitgaven.
- Doelstellingen.
- Conversies.
- Leads.
- Kosten per conversie.
- Creatives.
- Advertentieteksten.
- A/B-tests.
- Optimalisaties.
- Tracking.
- Budgetwaarschuwingen.
- Resultaatrapportages.

## 17.4 Contentcreatie

Functionaliteiten:

- Centrale contentkalender.
- Contentkalender per klant.
- Contentideeën.
- Contentformats.
- Contentpijlers.
- Scripts.
- Captions.
- Hashtags.
- Opnameplanning.
- Montage.
- Publicatieplanning.
- Feedback.
- Goedkeuringen.
- Gepubliceerde content.
- Afgesproken aantallen.
- Geleverde aantallen.
- Contentprestaties.

## 17.5 Fotografie en video

Functionaliteiten:

- Shootplanning.
- Klantbriefings.
- Locaties.
- Shotlists.
- Benodigdheden.
- Apparatuur.
- Deelnemers.
- Fotoselecties.
- Nabewerking.
- Videomontage.
- Beeldbanken.
- Bestandsopleveringen.
- Gebruiksrechten.
- Klantgoedkeuring.

## 17.6 Grafische vormgeving

Functionaliteiten:

- Ontwerpaanvragen.
- Briefings.
- Huisstijlrichtlijnen.
- Logoarchieven.
- Ontwerpversies.
- Revisierondes.
- Klantfeedback.
- Drukwerkspecificaties.
- Proefdrukken.
- Drukwerkbestellingen.
- Leveranciers.
- Inkoopprijzen.
- Leverdata.
- Definitieve bestanden.

## 17.7 Drone

Functionaliteiten:

- Droneprojecten.
- Vluchtplanning.
- Locaties.
- Weersinformatie.
- Luchtruimregistratie.
- Toestemmingen.
- Vergunningen.
- Veiligheidschecklists.
- Apparatuurbeheer.
- Onderhoud.
- Vluchtlogboeken.
- Beeldmateriaal.
- Opleveringen.

## 17.8 AI en automatisering

Functionaliteiten:

- AI-projecten.
- Interne AI-tools.
- Promptbibliotheek.
- Klantspecifieke prompts.
- Automatiseringsprojecten.
- AI-workflows.
- AI-gebruik.
- AI-kosten.
- Technische documentatie.
- Experimentele tools.
- Goedgekeurde productietools.

---

# 18. Rapportages en rapportagebouwer

Het bouwen, beheren en delen van rapportages wordt een volwaardige kernmodule van het systeem.

Rapportages mogen niet uitsluitend bestaan uit een intern dashboard of enkele automatisch gegenereerde cijfers.

De Leo Media moet professionele, visueel aantrekkelijke rapportages kunnen maken die daadwerkelijk met klanten gedeeld kunnen worden.

## 18.1 Rapportagetypes

Ondersteun minimaal:

- Maandrapportage online marketing.
- SEO-rapportage.
- GEO-rapportage.
- Advertisingrapportage.
- Socialmediarapportage.
- Contentrapportage.
- Websiteprestatie-rapportage.
- Websiteonderhoudsrapportage.
- Projectrapportage.
- Kwartaalrapportage.
- Jaarrapportage.
- Algemene gecombineerde klantrapportage.
- Interne managementrapportage.
- Volledig vrije rapportage.

## 18.2 Visuele rapportagebouwer

Ontwikkel een modulaire rapportagebouwer waarin medewerkers zelf rapportages kunnen samenstellen.

Beschikbare contentblokken:

- Voorblad.
- Klantlogo.
- De Leo Media-logo.
- Titel.
- Tussenkop.
- Tekstblok.
- Afbeelding.
- Screenshot.
- KPI-kaart.
- Lijngrafiek.
- Staafdiagram.
- Tabel.
- Vergelijking met vorige periode.
- Doelstelling.
- Voortgangsbalk.
- Uitgevoerde werkzaamheden.
- Resultaten.
- Conclusies.
- Aanbevelingen.
- Actiepunten.
- Planning voor volgende maand.
- Vrije contentblokken.

Blokken moeten kunnen worden toegevoegd, verwijderd, aangepast en verplaatst.

De rapportagebouwer toont direct een visueel voorbeeld van het eindresultaat.

## 18.3 Rapportagesjablonen

Medewerkers met de juiste rechten kunnen eigen rapportagesjablonen maken.

Bijvoorbeeld een standaard maandrapportage voor marketingklanten met:

1. Managementsamenvatting.
2. Belangrijkste resultaten.
3. Websiteverkeer.
4. SEO-prestaties.
5. Socialmediaprestaties.
6. Advertentieresultaten.
7. Uitgevoerde werkzaamheden.
8. Conclusies.
9. Aanbevelingen.
10. Planning komende maand.

Per klant kunnen onderdelen worden verborgen of toegevoegd.

De rapportage maakt gebruik van een consistente De Leo Media-huisstijl, gecombineerd met het klantlogo en eventueel klantspecifieke stijlelementen.

## 18.4 Gegevensbronnen

Rapportages moeten kunnen worden gevuld met:

- Handmatig ingevoerde gegevens.
- Gegevens uit het CRM.
- CSV-imports.
- Google Analytics.
- Google Search Console.
- Google Ads.
- Meta Ads.
- Socialmediastatistieken.
- Websitegegevens.
- Urenregistraties.
- Uitgevoerde taken.
- Projectvoortgang.
- Overige ondersteunde externe databronnen.

De rapportagebouwer moet al volledig bruikbaar zijn voordat alle externe API-koppelingen beschikbaar zijn.

Bij automatisch opgehaalde gegevens moet zichtbaar zijn uit welke bron de gegevens komen, over welke periode ze gaan en wanneer ze voor het laatst zijn bijgewerkt.

Ontbrekende gegevens mogen niet als een resultaat van nul worden weergegeven.

## 18.5 AI-ondersteuning

AI kan ondersteunen bij:

- Resultaten samenvatten.
- Positieve en negatieve ontwikkelingen benoemen.
- Verschillen tussen periodes uitleggen.
- Conclusies schrijven.
- Aanbevelingen voorstellen.
- Vakjargon begrijpelijk maken voor klanten.
- Een managementsamenvatting schrijven.
- Actiepunten voor de volgende maand voorstellen.

AI mag geen ontbrekende resultaten of statistieken verzinnen.

Alle AI-teksten kunnen worden aangepast voordat de rapportage wordt goedgekeurd.

## 18.6 Samenwerking aan rapportages

Meerdere medewerkers kunnen bijdragen aan één klantrapportage.

Bijvoorbeeld:

- Remke vult SEO-resultaten in.
- Dean voegt advertentieresultaten toe.
- Julia en Isa voegen contentresultaten toe.
- Glenn voegt websiteontwikkelingen toe.
- Rianne controleert de totale rapportage.
- De rapportage wordt vervolgens gedeeld met de klant.

## 18.7 Rapportagestatussen

Concept → In voorbereiding → Wacht op input → Ter controle → Goedgekeurd → Gedeeld met klant → Gearchiveerd.

Bij iedere statuswijziging kan de betreffende medewerker automatisch een melding ontvangen.

## 18.8 Rapportages delen met klanten

Rapportages moeten op meerdere manieren gedeeld kunnen worden:

- Downloadbare PDF.
- Beveiligde online rapportagelink.
- Via het klantportaal.
- Via een e-mail met rapportagelink.
- Via een e-mail met PDF-bijlage.

Een online rapportage moet ook mobiel goed leesbaar zijn.

Bij gedeelde rapportages moet geregistreerd kunnen worden wanneer en door wie deze is gedeeld. Bekijken of downloaden kan worden geregistreerd voor zover dit technisch betrouwbaar en privacyvriendelijk mogelijk is.

Gedeelde links kunnen worden ingetrokken of van een vervaldatum worden voorzien.

Een goedgekeurde en gedeelde rapportage blijft als historische versie bewaard.

## 18.9 Rapportagearchief

Iedere klant krijgt een eigen rapportagearchief.

Hierin kunnen rapportages per maand, kwartaal, jaar, dienst, vakgebied en rapportagetype worden teruggevonden.

Resultaten kunnen worden vergeleken met eerdere periodes.

## 18.10 Centrale rapportageplanning

Er komt een algemeen rapportageoverzicht waarin zichtbaar is:

- Welke klanten een rapportage moeten ontvangen.
- Welke rapportages deze maand nog gemaakt moeten worden.
- Wie verantwoordelijk is.
- Welke input ontbreekt.
- Welke rapportages wachten op goedkeuring.
- Welke rapportages al gedeeld zijn.
- Welke rapportages te laat zijn.

Terugkerende rapportages kunnen automatisch worden aangemaakt op basis van de dienstverlening van een klant.

---

# 19. Tools-omgeving

Het CRM krijgt een afzonderlijk hoofdmenuonderdeel met de naam **Tools**.

Dit wordt een centrale gereedschapskist voor alle medewerkers van De Leo Media.

Niet iedere tool hoeft technisch binnen het CRM zelf te draaien. Bestaande externe tools mogen hun eigen infrastructuur behouden, maar moeten wel vanuit het CRM bereikbaar zijn.

## 19.1 QR-codegenerator

De bestaande tool op:

https://qr.deleomedia.nl

moet worden geïntegreerd in de Tools-omgeving.

De huidige tool mag extern blijven draaien.

Binnen het CRM krijgt deze een eigen tegel met naam, omschrijving, icoon en directe toegang.

Indien technisch mogelijk kan de tool binnen het CRM worden weergegeven. Wanneer dit niet mogelijk is, wordt de externe tool geopend in een nieuw tabblad.

Een toekomstige koppeling kan ervoor zorgen dat QR-codes direct aan klantdossiers en projecten kunnen worden gekoppeld.

De bestaande QR-tool mag niet worden beschadigd of onnodig opnieuw worden gebouwd.

## 19.2 Transfertool

Ontwikkel of integreer een transfertool waarmee medewerkers grote bestanden kunnen delen met klanten en externe partijen.

Gewenste functionaliteiten:

- Meerdere bestanden uploaden.
- Grote foto- en videobestanden delen.
- Downloadlink genereren.
- Ontvanger toevoegen.
- Persoonlijk bericht toevoegen.
- Vervaldatum instellen.
- Optionele wachtwoordbeveiliging.
- Downloadregistratie.
- Transfer intrekken.
- Transfer koppelen aan een klant.
- Transfer koppelen aan een project.
- Historisch overzicht van verstuurde transfers.
- Automatische verwijdering na de bewaartermijn.

De transfertool moet niet leiden tot onbeheersbare opslagkosten.

## 19.3 Overige tools

De Tools-omgeving moet eenvoudig kunnen worden uitgebreid met bijvoorbeeld:

- UTM-generator.
- Wachtwoordgenerator.
- SEO-previewtool.
- Metatitel- en metabeschrijvingstool.
- Website-audittool.
- GEO-analysetool.
- Afbeeldingsconverter.
- Afbeeldingscompressie.
- Bestandsconverter.
- PDF-tools.
- Kleurconverter.
- Kleurpaletgenerator.
- Advertentietekstgenerator.
- Captiongenerator.
- Promptbibliotheek.
- Klantonboardingtool.
- Interne calculatietools.
- Offertecalculator.
- Hostingcalculator.
- Contentideeëngenerator.

## 19.4 Tools beheren

Een bevoegde beheerder kan nieuwe tools toevoegen via de instellingen.

Per tool kunnen worden ingesteld:

- Naam.
- Omschrijving.
- Icoon.
- Categorie.
- Interne of externe tool.
- URL.
- Beschikbare gebruikersrollen.
- Beschikbare vakgebieden.
- Openen binnen het systeem of in een nieuw tabblad.
- Actief of inactief.
- Volgorde.

Medewerkers kunnen favoriete tools toevoegen aan hun persoonlijke dashboard.

Hierdoor kan De Leo Media in de toekomst nieuwe interne tools ontwikkelen zonder iedere keer het CRM zelf uitgebreid te hoeven aanpassen.

---

# 20. Klantonboarding

Iedere nieuwe klant kan automatisch een onboardingtraject krijgen.

Het onboardingtraject wordt afgestemd op de afgenomen diensten.

Voorbeelden van benodigde onderdelen:

- Bedrijfsinformatie.
- Contactpersonen.
- Logo's.
- Huisstijlrichtlijnen.
- Bedrijfsfoto's.
- Website-informatie.
- Hostingtoegang.
- Domeintoegang.
- Google Analytics.
- Google Search Console.
- Google Bedrijfsprofiel.
- Google Ads.
- Meta Business Manager.
- Facebook.
- Instagram.
- LinkedIn.
- TikTok.
- Overige platformen.

De klant krijgt duidelijke instructies, directe links naar relevante platformen en een checklist.

Per onderdeel wordt bijgehouden of informatie is aangevraagd, aangeleverd, gecontroleerd of afgekeurd.

Intern moet zichtbaar zijn welke ontbrekende informatie een project blokkeert.

---

# 21. Bestandsbeheer en beeldbank

Iedere klant en ieder project krijgt een eigen bestandenomgeving.

Functionaliteiten:

- Mappenstructuur.
- Bestandsuploads.
- Externe opslagkoppelingen.
- Afbeeldingen.
- Video's.
- PDF's.
- Documenten.
- Ontwerpbestanden.
- Versiebeheer.
- Bestandsvoorbeelden.
- Tags.
- Zoekfunctie.
- Downloadlinks.
- Toegangsrechten.
- Bewaartermijnen.
- Interne en externe zichtbaarheid.

Bestanden kunnen worden gekoppeld aan klanten, projecten, taken, rapportages en opleveringen zonder dat onnodige kopieën ontstaan.

Voor grote mediabestanden moet schaalbare externe opslag mogelijk zijn.

---

# 22. Feedback en goedkeuringen

Het systeem krijgt een centrale goedkeuringsmodule.

Deze wordt onder andere gebruikt voor:

- Websites.
- Websiteontwerpen.
- Logo's.
- Grafische ontwerpen.
- Content.
- Advertentiecreatives.
- Foto's.
- Video's.
- Rapportages.
- Offertes.
- Uren.
- Uitgaven.

Feedback moet gekoppeld kunnen worden aan een specifieke versie van een bestand of oplevering.

Een nieuwe versie maakt een eerder akkoord niet automatisch geldig voor de nieuwe versie.

Bij afwijzing kan een toelichting worden toegevoegd.

Het systeem houdt bij wie iets heeft goedgekeurd, wanneer dit is gebeurd en op welke versie het akkoord betrekking heeft.

---

# 23. Communicatie en notificaties

Interne en externe communicatie moet zoveel mogelijk gekoppeld worden aan relevante dossiers.

Functionaliteiten:

- Interne opmerkingen.
- @vermeldingen.
- Taakreacties.
- Projectreacties.
- Klantupdates.
- Gespreksverslagen.
- E-mailregistratie.
- Interne meldingen.
- E-mailmeldingen.
- Persoonlijke notificatievoorkeuren.

Medewerkers ontvangen bijvoorbeeld meldingen wanneer een taak wordt toegewezen, een klant feedback geeft, een deadline nadert, een rapportage gecontroleerd moet worden of een collega werkzaamheden heeft afgerond.

Interne communicatie blijft strikt gescheiden van klantzichtbare communicatie.

---

# 24. Support en wijzigingsverzoeken

Klanten kunnen via het klantportaal of een gekoppeld formulier een verzoek indienen.

Een supportverzoek bevat:

- Klant.
- Contactpersoon.
- Omschrijving.
- Categorie.
- Prioriteit.
- Bijlagen.
- Verantwoordelijke.
- Status.
- Eventuele deadline.
- Uitgevoerde werkzaamheden.
- Geregistreerde uren.
- Kostenindicatie indien relevant.

Maak onderscheid tussen:

- Technische storingen.
- Onderhoud.
- Garantie.
- Reguliere contractwerkzaamheden.
- Losse werkzaamheden.
- Meerwerk.
- Nieuwe commerciële aanvragen.

Losse werkzaamheden kunnen vanuit een supportverzoek direct worden doorgestuurd naar de losse-urenworkflow van Arshed.

---

# 25. Klantportaal

Iedere klant kan één of meerdere beveiligde klantaccounts krijgen.

Het klantportaal krijgt een vereenvoudigde professionele vormgeving in de huisstijl van De Leo Media.

De klant kan hier:

- Eigen projecten bekijken.
- Projectvoortgang volgen.
- Aangeleverde werkzaamheden bekijken.
- Contentplanningen bekijken.
- Feedback geven.
- Werkzaamheden goedkeuren.
- Bestanden downloaden.
- Bestanden uploaden.
- Rapportages bekijken.
- Rapportages downloaden.
- Facturen bekijken.
- Supportverzoeken indienen.
- Onboardingchecklists afronden.
- Eigen contactinformatie beheren.

De klant ziet uitsluitend informatie die expliciet voor de klant beschikbaar is gesteld.

Interne opmerkingen, winstmarges, personeelsinformatie en interne urenregistraties blijven verborgen.

---

# 26. Financiën en facturatie

Het CRM moet inzicht geven in de financiële bedrijfsvoering van De Leo Media.

Het systeem hoeft in eerste instantie geen volledig boekhoudpakket te vervangen.

## 26.1 Financiële onderdelen

- Eenmalige omzet.
- Maandelijkse omzet.
- Jaarlijkse omzet.
- Terugkerende inkomsten.
- MRR.
- ARR.
- Openstaande offertes.
- Verwachte verkoopwaarde.
- Contractwaarde.
- Facturatieverzoeken.
- Gefactureerde omzet.
- Ontvangen betalingen.
- Openstaande facturen.
- Inkoopkosten.
- Hostingkosten.
- Licentiekosten.
- Drukwerkkosten.
- Freelancerkosten.
- Interne uren-kostprijzen.
- Winstgevendheid per project.
- Winstgevendheid per klant.
- Winstgevendheid per vakgebied.

Alle bedragen worden standaard exclusief btw weergegeven. Bij offertes en facturen worden ook btw en totaalbedragen inclusief btw correct weergegeven.

## 26.2 Facturatieverzoeken

Facturatieverzoeken kunnen ontstaan vanuit:

- Geaccepteerde offertes.
- Afgeronde projecten.
- Projectmijlpalen.
- Contracten.
- Maandelijkse abonnementen.
- Losse uren.
- Meerwerk.
- Drukwerk.
- Hostingverlengingen.
- Domeinverlengingen.
- Andere eenmalige werkzaamheden.

Standaardstatussen:

Open → Ter controle → Goedgekeurd → Gefactureerd → Betaald.

Aanvullende statussen zijn gedeeltelijk betaald, gecrediteerd en geannuleerd.

Het boekhoudpakket kan later worden gekoppeld om factuurnummers en betaalstatussen te synchroniseren.

Advertentiebudgetten van klanten worden afzonderlijk van de eigen dienstverlening en omzet geregistreerd.

## 26.3 Kosteninventarisatie

Er moet een centraal kostenoverzicht komen voor alle zakelijke diensten en leveranciers.

Bijvoorbeeld:

- Hosting.
- Domeinen.
- E-mailpakketten.
- Softwarelicenties.
- WordPress-plugins.
- AI-abonnementen.
- Externe opslag.
- Freelancers.
- Drukkerijen.
- Overige leveranciers.

Kosten kunnen worden toegewezen aan één klant, meerdere klanten of algemene bedrijfskosten.

Hierdoor kan de werkelijke marge per klant beter worden berekend.

---

# 27. Managementrapportages en KPI's

De directie krijgt een afzonderlijke managementomgeving.

Rapportages en KPI's:

- Omzet per maand, kwartaal en jaar.
- Omzet per klant.
- Omzet per vakgebied.
- Omzet per dienst.
- MRR en ARR.
- Nieuwe contractwaarde.
- Verloren contractwaarde.
- Klantgroei.
- Klantverloop.
- Salesconversie.
- Gemiddelde klantwaarde.
- Openstaande offertes.
- Openstaande facturen.
- Nog te factureren uren.
- Projectrendement.
- Declarabele uren.
- Niet-declarabele uren.
- Beschikbare capaciteit.
- Geplande tegenover geregistreerde uren.
- Urenbudgetoverschrijdingen.
- Projecten die achterlopen.
- Klanten die extra aandacht nodig hebben.
- Voortgang bedrijfsdoelstellingen.

Voorspellingen worden duidelijk onderscheiden van gerealiseerde resultaten.

Productiviteitsgegevens worden gebruikt om planning en processen te verbeteren en moeten altijd in de juiste context worden geïnterpreteerd.

---

# 28. Personeelsbeheer en interne organisatie

De teamomgeving wordt uitgebreid met:

- Medewerkersprofielen.
- Afdelingen.
- Functies.
- Werkdagen.
- Contracturen.
- Verlofaanvragen.
- Beschikbaarheid.
- Medewerkersonboarding.
- Stagebegeleiding.
- Leerdoelen.
- Evaluatiemomenten.
- Trainingen.
- Interne documenten.
- Toegewezen apparatuur.
- Account- en toegangschecklists.
- Offboarding.

Vertrouwelijke personeelsgegevens worden afzonderlijk beveiligd.

Medische gegevens horen niet thuis in het algemene CRM.

---

# 29. Kennisbank en interne procedures

De kennisbank wordt de centrale plek voor interne kennis en bedrijfsprocessen.

Voorbeelden:

- Nieuwe klant onboarden.
- Website ontwikkelen.
- Website live zetten.
- Hosting verhuizen.
- E-mail migreren.
- Websiteonderhoud uitvoeren.
- SEO-audit uitvoeren.
- Advertentiecampagne opzetten.
- Fotoshoot voorbereiden.
- Content opleveren.
- Drukwerk bestellen.
- Rapportage maken.
- Losse uren registreren.
- Supportverzoeken verwerken.
- Nieuwe medewerker inwerken.

Documenten kunnen worden ingedeeld op afdeling, vakgebied, onderwerp en toegangsrechten.

Handleidingen kunnen direct aan taken en projecttemplates worden gekoppeld.

Ook vergadernotulen, interne besluiten, handige links, templates en standaarddocumenten krijgen hier een plek.

---

# 30. AI-assistent

Het systeem krijgt op termijn een centrale AI-assistent die geïntegreerd wordt in de verschillende modules.

Voorbeelden:

- Klantdossiers samenvatten.
- Projectstatus samenvatten.
- Opvolgmails schrijven.
- Offerteteksten voorbereiden.
- Websitebriefings opstellen.
- Sitemaps voorstellen.
- SEO- en GEO-verbeteringen voorstellen.
- Contentideeën genereren.
- Captions schrijven.
- Videoscripts maken.
- Advertentieteksten schrijven.
- Rapportages samenvatten.
- Resultaten uitleggen.
- Taken voorstellen.
- Commerciële kansen signaleren.
- Interne kennisbank doorzoeken.
- Knelpunten in bedrijfsprocessen signaleren.

AI-functionaliteiten worden contextgericht aangeboden.

Binnen een klantdossier kan de AI-assistent bijvoorbeeld rekening houden met de betreffende klant, afgenomen diensten, toegestane communicatiehistorie en lopende projecten.

AI krijgt nooit toegang tot gegevens waarvoor de gebruiker zelf geen toegangsrechten heeft.

AI mag niet zonder expliciet akkoord e-mails versturen, advertenties aanpassen, financiële wijzigingen doorvoeren, gegevens verwijderen of andere externe acties uitvoeren.

---

# 31. Automatiseringen

Het systeem krijgt een centrale automatiseringsmodule.

Automatiseringen werken op basis van:

**Trigger → Voorwaarden → Actie**

Voorbeelden:

| Trigger | Actie |
|---|---|
| Nieuwe lead | Opvolgtaak aanmaken |
| Offerte geaccepteerd | Klant en project aanmaken |
| Nieuw contract | Terugkerende taken genereren |
| Nieuwe maand | Maandelijkse klanttaken aanmaken |
| Nieuwe rapportageperiode | Rapportageconcept aanmaken |
| Losse uren ingediend | Melding naar Arshed |
| Losse uren goedgekeurd | Facturatieverzoek voorbereiden |
| Taak afgerond | Volgende medewerker informeren |
| Deadline nadert | Herinnering versturen |
| Website live | Onderhoudsproces starten |
| Domein verloopt binnenkort | Technische beheerder waarschuwen |
| Contract verloopt binnenkort | Verlengingstaak aanmaken |
| Advertentiebudget bijna bereikt | Dean informeren |
| Klantfeedback ontvangen | Verantwoordelijke informeren |
| Klant lange tijd niet gesproken | Contactmoment voorstellen |
| Nieuwe medewerker | Onboarding starten |
| Stageperiode afgelopen | Account deactiveren |

Bevoegde beheerders moeten automatiseringen zelf kunnen configureren, activeren en uitschakelen.

Iedere automatische uitvoering wordt gelogd.

Automatiseringen mogen bij een fout of herhaalde uitvoering geen dubbele projecten, taken, uren of facturatieverzoeken veroorzaken.

---

# 32. Externe koppelingen

Het systeem wordt voorbereid op koppelingen met bestaande software.

Mogelijke integraties:

- Google Agenda.
- Outlook Agenda.
- Zakelijke e-mail.
- Google Drive.
- OneDrive.
- Trello.
- Boekhoudsoftware.
- Google Analytics.
- Google Search Console.
- Google Ads.
- Meta Ads.
- Facebook.
- Instagram.
- LinkedIn.
- TikTok.
- WordPress.
- WooCommerce.
- Hostingproviders.
- Domeinproviders.
- Wachtwoordmanager.
- AI-providers.
- QR-codegenerator.
- Transfertool.

Iedere koppeling krijgt een eigen configuratieomgeving met verbindingsstatus, laatste synchronisatie, foutmeldingen en eventuele benodigde toegangsrechten.

De exacte mogelijkheden hangen af van de ondersteunde API's en beschikbare accounts.

Een ontbrekende koppeling mag de normale handmatige werking van het CRM niet blokkeren.

---

# 33. Hoofdnavigatie

De voorgestelde navigatiestructuur is:

## Algemeen

- Dashboard
- Mijn werk
- Agenda
- Meldingen

## CRM & Sales

- Klanten
- Contactpersonen
- Leads
- Salespipeline
- Offertes
- Contracten
- Diensten

## Projectmanagement

- Projecten
- Taken
- Teamplanning
- Urenregistratie
- Losse uren & meerwerk
- Support
- Goedkeuringen

## Werkplekken

- Webdesign
- Hosting & domeinen
- SEO & GEO
- Online marketing
- Advertising
- Contentcreatie
- Fotografie & video
- Grafische vormgeving
- Drone
- AI & automatisering

## Rapportages

- Rapportageoverzicht
- Rapportagebouwer
- Rapportagesjablonen
- Rapportageplanning
- Gedeelde rapportages
- Managementrapportages

## Bedrijfsvoering

- Financiën
- Facturatieverzoeken
- Kosten
- Team
- Personeel
- Bestanden
- Kennisbank

## Tools

- QR-codegenerator
- Transfertool
- AI-tools
- Favoriete tools
- Overige tools

## Systeem

- Automatiseringen
- Koppelingen
- Gebruikersrollen
- Instellingen
- Beveiliging
- Auditlog
- Prullenbak

De menu-indeling is dynamisch en gebaseerd op de rechten van de gebruiker.

---

# 34. Beveiliging en gegevensbeheer

Vanaf de eerste ontwikkelfase wordt rekening gehouden met beveiliging.

Minimale vereisten:

- Beveiligde authenticatie.
- Tweestapsverificatie.
- Veilige wachtwoordopslag.
- Uitnodigingsgebaseerde registratie.
- Sessiebeheer.
- Server-side autorisatie.
- Beveiligde API-endpoints.
- Beveiligde bestandsopslag.
- Bescherming tegen ongeautoriseerde toegang.
- Auditlog.
- Wijzigingshistorie.
- Prullenbak.
- Herstel van verwijderde gegevens.
- Geautomatiseerde back-ups.
- Geteste herstelprocedures.
- Beveiligde opslag van API-sleutels.
- Instelbare bewaartermijnen.
- AVG-conforme verwerking.
- Scheiding tussen interne en externe gegevens.
- Beveiligde klantportalen.
- Intrekbare gedeelde links.

De beveiliging mag niet uitsluitend gebaseerd zijn op het verbergen van knoppen in de interface.

Bij iedere actie wordt daadwerkelijk gecontroleerd of de gebruiker toegang heeft tot de betreffende gegevens.

---

# 35. Technische architectuur

De applicatie moet modulair en schaalbaar worden opgebouwd.

Technische uitgangspunten:

- Eén centrale relationele database.
- Eén centrale klantenstructuur.
- Eén centrale gebruikersstructuur.
- Eén centrale takenstructuur.
- Eén centrale projectenstructuur.
- Herbruikbare frontendcomponenten.
- Centrale bedrijfslogica.
- Centrale rechtencontrole.
- Duidelijke relaties tussen gegevens.
- API-voorbereiding.
- Versiebeheer.
- Gecontroleerde databasemigraties.
- Gescheiden ontwikkel-, test- en productieomgeving.
- Automatische back-ups.
- Uitbreidbare opslagarchitectuur.
- Technische documentatie.

Alle gegevens worden daadwerkelijk persistent opgeslagen.

Er mogen geen losse subsystemen ontstaan waarin dezelfde klanten, medewerkers of projecten opnieuw worden geregistreerd.

De definitieve technische stack wordt tijdens de eerste fase gekozen en onderbouwd op basis van onderhoudbaarheid, beveiliging, schaalbaarheid en kosten.

---

# 36. Gefaseerde ontwikkeling

Het systeem wordt volledig gefaseerd ontwikkeld.

Vormgeving, gebruiksvriendelijkheid, beveiliging en gegevensopslag zijn in iedere fase onderdeel van de oplevering.

## Fase 1 – Technisch fundament en definitief designsysteem

Bouw de basis van de applicatie.

Onderdelen:

- Technische architectuur.
- Databasefundament.
- Applicatiestructuur.
- Centrale layout.
- Sidebar.
- Bovenbalk.
- Huisstijl.
- Typografie.
- Kleuren.
- Designsysteem.
- Herbruikbare componenten.
- Responsive weergaven.
- Algemene instellingen.
- Basis voor beveiliging.
- Foutafhandeling.
- Versiebeheer.

Maak ook visuele ontwerpen voor het dashboard, de klantkaart, tabellen, formulieren en projectpagina's.

**Oplevering:** een professioneel vormgegeven applicatiefundament waarop alle volgende modules aansluiten.

## Fase 2 – Authenticatie, rollen en rechten

- Login.
- Wachtwoordherstel.
- Uitnodigingen.
- Tweestapsverificatie.
- Rollen.
- Rechtenmatrix.
- Gebruikersbeheer.
- Accountstatussen.
- Sessiebeheer.
- Auditlog.
- Toegangscontroles.

**Oplevering:** een volledig beveiligde omgeving waarin verschillende gebruikersrollen correct functioneren.

## Fase 3 – Medewerkers en persoonlijke dashboards

- Huidige medewerkers voorbereiden.
- Medewerkersprofielen.
- Afdelingen.
- Vakgebieden.
- Teamstructuur.
- Persoonlijke dashboards.
- Configureerbare widgets.
- Persoonlijke instellingen.
- Medewerkers toevoegen.
- Stagiairs en tijdelijke gebruikers.

**Oplevering:** iedere medewerker heeft een eigen account en persoonlijke werkplek.

## Fase 4 – CRM en klantdossiers

- Klantenoverzicht.
- Klantkaarten.
- Contactpersonen.
- Klantstatussen.
- Klantgezondheid.
- Accountmanagers.
- Interne notities.
- Klantlogboek.
- Filters en zoekfuncties.
- CSV-import en -export.

**Oplevering:** alle klanten kunnen centraal worden beheerd.

## Fase 5 – Takenmanagement en communicatie

- Takenlijsten.
- Kanban-bord.
- Persoonlijke taken.
- Taaktoewijzing.
- Deadlines.
- Prioriteiten.
- Subtaken.
- Checklists.
- Opmerkingen.
- @vermeldingen.
- Meldingen.
- Terugkerende taken.

**Oplevering:** medewerkers kunnen dagelijkse werkzaamheden volledig beheren.

## Fase 6 – Projectmanagement

- Projecten.
- Projectfases.
- Projecttemplates.
- Projectleiders.
- Mijlpalen.
- Afhankelijkheden.
- Urenbudgetten.
- Projectvoortgang.
- Opleveringen.
- Samenwerking tussen vakgebieden.

**Oplevering:** complete klantprojecten kunnen binnen het systeem worden uitgevoerd.

## Fase 7 – Planning, urenregistratie en losse uren

- Bedrijfsagenda.
- Persoonlijke agenda.
- Teamplanning.
- Capaciteit.
- Timers.
- Handmatige urenregistratie.
- Losse uren registreren.
- Meerwerk.
- Persoonlijke inbox voor Arshed.
- Goedkeuring van uren.
- Voorbereiding facturatieverzoeken.

**Oplevering:** alle medewerkers kunnen hun uren registreren en Arshed kan losse uren centraal verwerken.

## Fase 8 – Tools-omgeving

- Centraal toolsoverzicht.
- Toolbeheer.
- Persoonlijke favorieten.
- Integratie qr.deleomedia.nl.
- Transfertool integreren of ontwikkelen.
- Voorbereiding op toekomstige interne tools.

**Oplevering:** alle medewerkers hebben vanuit het CRM toegang tot de relevante interne tools.

## Fase 9 – Diensten, sales en offertes

- Dienstenbibliotheek.
- Tarieven.
- Leadmanagement.
- Salespipeline.
- Commerciële kansen.
- Offertebouwer.
- PDF-export.
- Digitale acceptatie.
- Offertehistorie.
- Omzetting van lead naar klant.

**Oplevering:** het volledige verkoopproces kan vanuit het CRM worden beheerd.

## Fase 10 – Contracten en klantonboarding

- Contractbeheer.
- Abonnementen.
- Terugkerende diensten.
- Inbegrepen uren.
- Meerwerktarieven.
- Verlengingen.
- Opzeggingen.
- Klantonboarding.
- Intakeformulieren.
- Toegangschecklists.
- Automatische projectgeneratie.

**Oplevering:** nieuwe klanten kunnen gestructureerd van sales naar uitvoering worden overgedragen.

## Fase 11 – Rapportagebouwer

- Rapportageoverzicht.
- Visuele rapportagebouwer.
- Herbruikbare rapportageblokken.
- Grafieken.
- Tabellen.
- KPI's.
- Rapportagesjablonen.
- Handmatige invoer.
- CSV-import.
- CRM-gegevens.
- Rapportageplanning.
- Goedkeuringen.
- PDF-export.
- Online rapportagelinks.
- Rapportagearchief.

**Oplevering:** medewerkers kunnen complete, professioneel vormgegeven klantrapportages maken en delen, ook zonder externe API-koppelingen.

## Fase 12 – Vakgebied-werkplekken

Deze fase wordt verder opgesplitst.

| Subfase | Werkplek |
|---|---|
| 12A | Webdesign |
| 12B | Hosting en domeinbeheer |
| 12C | SEO en GEO |
| 12D | Online marketing |
| 12E | Contentcreatie |
| 12F | Advertising |
| 12G | Grafische vormgeving |
| 12H | Fotografie en video |
| 12I | Drone |
| 12J | AI en automatiseringsprojecten |

Iedere werkplek maakt gebruik van de bestaande centrale klanten-, projecten-, taken-, uren- en rapportagemodules.

**Oplevering:** iedere medewerker heeft een volledig functionele werkplek voor het eigen vakgebied.

## Fase 13 – Bestanden, feedback en goedkeuringen

- Bestandsbeheer.
- Beeldbanken.
- Externe opslag.
- Versiebeheer.
- Bestandsvoorbeelden.
- Opleveringen.
- Revisies.
- Goedkeuringsverzoeken.
- Interne en externe feedback.

**Oplevering:** alle werkzaamheden kunnen gestructureerd worden opgeleverd en gecontroleerd.

## Fase 14 – Support en klantportaal

- Supporttickets.
- Wijzigingsverzoeken.
- Klantaccounts.
- Klantdashboard.
- Projectvoortgang.
- Klantgoedkeuringen.
- Rapportages.
- Bestanden.
- Facturen zodra beschikbaar.
- Onboardingchecklists.
- Klantcommunicatie.

**Oplevering:** klanten kunnen zelfstandig hun werkzaamheden volgen, feedback geven en informatie aanleveren.

## Fase 15 – Financiën en managementdashboard

- Omzetoverzichten.
- Facturatieverzoeken.
- Losse uren factureren.
- Contractwaarden.
- MRR en ARR.
- Kosteninventarisatie.
- Inkoopkosten.
- Projectrendement.
- Klantwinstgevendheid.
- Managementrapportages.
- Financiële KPI's.
- Omzetprognoses.

**Oplevering:** Serena en Arshed hebben volledig inzicht in de geregistreerde financiële bedrijfsvoering.

## Fase 16 – Personeel en kennisbank

- Verlof.
- Beschikbaarheid.
- Medewerkersonboarding.
- Stagebegeleiding.
- Evaluaties.
- Leerdoelen.
- Apparatuurbeheer.
- Interne procedures.
- Handleidingen.
- Vergadernotulen.
- Interne documenten.

**Oplevering:** ook de interne bedrijfsorganisatie kan vanuit het systeem worden beheerd.

## Fase 17 – Automatiseringen

- Automatiseringsregels.
- Triggers.
- Voorwaarden.
- Acties.
- Terugkerende werkzaamheden.
- Rapportageherinneringen.
- Contractherinneringen.
- Facturatiemomenten.
- Automatische overdrachten.
- Uitvoeringslogboeken.

**Oplevering:** terugkerende bedrijfsprocessen kunnen betrouwbaar geautomatiseerd worden.

## Fase 18 – Externe koppelingen

Deze fase wordt per koppeling uitgevoerd.

- E-mail.
- Agenda.
- Boekhouding.
- Google Analytics.
- Google Search Console.
- Google Ads.
- Meta Ads.
- Socialmediaplatformen.
- WordPress.
- Hostingproviders.
- Externe bestandsopslag.
- Trello-import.
- Overige tools.

**Oplevering:** relevante gegevens kunnen worden gesynchroniseerd zonder onnodige dubbele invoer.

## Fase 19 – AI Workspace

- Centrale AI-assistent.
- Contextgerichte AI-functionaliteiten.
- Promptbibliotheek.
- Klantdossiers samenvatten.
- Offerteteksten.
- Contentgeneratie.
- Rapportageteksten.
- Projectvoorstellen.
- Interne kennisbank raadplegen.
- Goedkeuringsprocessen.
- AI-gebruik en kosten.

**Oplevering:** AI is geïntegreerd in de dagelijkse werkzaamheden van alle vakgebieden.

## Fase 20 – Integrale optimalisatie en productieomgeving

- Functionele eindtesten.
- Autorisatietesten.
- Beveiligingstesten.
- Performancetesten.
- Mobiele optimalisatie.
- Back-up- en hersteltesten.
- Datamigratie.
- Gebruikerstesten.
- Technische documentatie.
- Gebruikershandleidingen.
- Productieconfiguratie.
- Monitoring.

**Oplevering:** een volledig geïntegreerd, professioneel en betrouwbaar bedrijfsmanagementsysteem.

---

# 37. Verplichte ontwikkelregels

Tijdens de volledige ontwikkeling gelden de volgende regels:

1. Werk uitsluitend aan de fase waarvoor expliciet opdracht is gegeven.
2. Houd bij iedere fase rekening met de toekomstige modules.
3. Begin iedere fase met het inventariseren van de bestaande code en databasestructuur.
4. Gebruik één centrale database en gedeelde bedrijfslogica.
5. Maak geen dubbele klant-, medewerkers-, projecten- of takenstructuren.
6. Gebruik bestaande componenten waar mogelijk.
7. Neem de definitieve vormgeving direct mee.
8. Lever iedere module visueel afgewerkt op.
9. Bouw geen niet-werkende knoppen of permanente nepfunctionaliteiten.
10. Gebruik fictieve gegevens uitsluitend in een herkenbare demo- of testomgeving.
11. Zorg dat alle ingevoerde gegevens daadwerkelijk worden opgeslagen.
12. Bouw iedere functionaliteit responsive.
13. Controleer toegangsrechten aan de serverkant.
14. Beveilig gevoelige gegevens.
15. Zorg voor duidelijke foutmeldingen.
16. Zorg voor goede laadstatussen en lege toestanden.
17. Voorkom dat nieuwe functionaliteiten bestaande onderdelen beschadigen.
18. Verwijder nooit bestaande gegevens zonder expliciete toestemming.
19. Gebruik gecontroleerde databasemigraties.
20. Houd de code overzichtelijk en onderhoudbaar.
21. Lever bij codewijzigingen volledige aangepaste bestanden op, geen losse fragmenten.
22. Documenteer technische keuzes.
23. Houd een changelog bij.
24. Test iedere fase voordat deze als afgerond wordt gemarkeerd.
25. Start nooit automatisch met de volgende fase.
26. Vermeld duidelijk welke functionaliteiten nog niet beschikbaar zijn.
27. Zorg dat handmatige workflows blijven werken wanneer externe koppelingen uitvallen.
28. Maak alle functionaliteiten uitbreidbaar zonder onnodige herbouw.
29. Zorg dat financiële registraties niet dubbel kunnen worden verwerkt.
30. Houd interne informatie strikt gescheiden van klantzichtbare informatie.

---

# 38. Werkwijze per ontwikkelfase

Iedere fase volgt dezelfde structuur.

## Stap 1 – Inventarisatie

Controleer de bestaande applicatie, database, componenten, rollen, eerdere wijzigingen en afhankelijkheden.

## Stap 2 – Functioneel ontwerp

Bepaal welke functionaliteiten nodig zijn, welke gebruikers ermee werken en hoe het onderdeel aansluit op bestaande modules.

## Stap 3 – Technisch ontwerp

Bepaal welke databasestructuren, API-endpoints, bedrijfslogica, componenten en beveiligingsmaatregelen nodig zijn.

## Stap 4 – Visueel ontwerp

Ontwerp de pagina's, tabellen, formulieren, modals, dashboards en mobiele weergaven binnen het centrale designsysteem.

## Stap 5 – Implementatie

Bouw de volledige functionaliteit, inclusief gegevensopslag, validatie, rechtencontrole, meldingen en foutafhandeling.

## Stap 6 – Testen

Controleer:

- Normale gebruikersprocessen.
- Gegevensopslag.
- Toegangsrechten.
- Uitzonderingen.
- Foutmeldingen.
- Mobiele weergave.
- Integratie met bestaande modules.
- Beveiliging.
- Behoud van bestaande gegevens.

## Stap 7 – Oplevering

Lever per fase een overzicht op met:

- Gebouwde functionaliteiten.
- Nieuwe pagina's.
- Gewijzigde pagina's.
- Nieuwe databaseonderdelen.
- Gewijzigde databaseonderdelen.
- Nieuwe bestanden.
- Gewijzigde bestanden.
- Uitgevoerde tests.
- Testresultaten.
- Bekende beperkingen.
- Openstaande punten.
- Gebruiksinstructies.
- Voortgang van het masterplan.

Een fase is pas afgerond wanneer de essentiële functionaliteiten daadwerkelijk werken en de vormgeving is afgewerkt.

---

# 39. Beoogd eindresultaat

De Leo Media Workspace moet uiteindelijk één centrale omgeving zijn waarin:

- Serena inzicht heeft in het volledige bedrijf.
- Arshed de administratie, losse uren, meerwerk en dronewerkzaamheden kan beheren.
- Glenn alle websites, hosting, domeinen, technische werkzaamheden en AI-projecten kan beheren.
- Rianne marketingwerkzaamheden en fotografie kan organiseren.
- Remke online marketing, SEO en rapportages kan uitvoeren.
- Isabel grafische opdrachten kan ontvangen, uitvoeren en opleveren.
- Julia en Isa alle content kunnen plannen, produceren en laten goedkeuren.
- Dean advertentiecampagnes, budgetten en resultaten kan beheren.
- Stagiairs gestructureerd kunnen werken onder begeleiding.
- Klanten hun eigen projecten, rapportages en opleveringen kunnen bekijken.
- Alle medewerkers toegang hebben tot relevante interne tools.
- Losse werkzaamheden niet meer vergeten worden bij de facturatie.
- Rapportages centraal worden gebouwd, gecontroleerd, gedeeld en gearchiveerd.
- Alle bedrijfsprocessen met elkaar verbonden zijn.

Het systeem moet De Leo Media minder afhankelijk maken van losse spreadsheets, losse tools, verspreide communicatie en handmatige administratieve processen.

Het einddoel is een eigen, professioneel en schaalbaar bedrijfsplatform dat jarenlang kan meegroeien met De Leo Media.
