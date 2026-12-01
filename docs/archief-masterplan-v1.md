# Masterplan – De Leo Media Workspace

Samengevoegde versie van (1) het uitgebreide masterplan en (2) de opdrachtomschrijving "CRM / dashboard voor De Leo Media", aangevuld met de nieuwe eisen van 1 december 2026. Dit document is de vaste bron voor alle fases. Per fase komt een aparte, gedetailleerde bouwopdracht in `docs/fases/`.

> **Werktitel:** De Leo Media Workspace – het digitale hart van het bedrijf: één omgeving waarin iedere medewerker zijn werk doet, klanten worden beheerd en de directie volledig inzicht heeft.

---

## 0. Wat is er nieuw ten opzichte van de eerdere versies

| # | Toevoeging | Waar verwerkt |
|---|---|---|
| A | **Vormgeving vanaf fase 1.** Er komt geen aparte "designfase". Het designsysteem (kleuren, typografie, componenten, licht/donker, mobiel) is in fase 1 vastgelegd en iedere volgende fase levert direct afgewerkte schermen op. | §10, fase 1 (gebouwd) |
| B | **Losse uren komen bij Arshed binnen.** Uren die niet onder een contract, abonnement of vaste projectprijs vallen, worden automatisch "losse uren" en verschijnen in een verwerkingslijst bij Arshed. | §4.8, fase 7 + 13 |
| C | **Tools-sectie in het menu.** Externe hulpmiddelen zoals **qr.deleomedia.nl** en een transfertool blijven extern draaien, maar zijn vanuit het menu bereikbaar en door beheerders te beheren. | §7, fase 1 (gebouwd) |
| D | **Klantrapportages bouwen én delen.** Een rapportagebouwer waarmee medewerkers rapportages samenstellen en veilig met klanten delen. | §4.16, fase 11 (bouwer + delen), 12 (portaal), 16 (automatische data) |
| E | **Scherpere rechten** uit de opdrachtomschrijving (wat een admin níet mag, strengere stagiairrechten). | §2 |

---

## 1. De centrale bedrijfsomgeving

Vier grote onderdelen, allemaal op dezelfde centrale gegevens:

- **CRM & commercie** – klanten, leads, offertes, contracten, klantrelaties, verkoopkansen.
- **Projectmanagement** – projecten, taken, planning, uren, capaciteit, opleveringen.
- **Vakgebied-werkplekken** – webdesign, SEO/marketing, content, advertising, fotografie, ontwerp, drone.
- **Bedrijfsvoering** – financiën, personeel, kennisbank, rapportages, automatiseringen, AI, tools.

Uitgangspunten: Nederlands, euro's, bedragen **exclusief btw**, Nederlandse datumnotatie, tijdzone Europe/Amsterdam, rustige professionele bedrijfsapp.

---

## 2. Rollen, rechten en bedrijfsstructuur

**Functie ≠ rol.** Iedere gebruiker heeft een basisrol, één of meer vakgebieden en eventueel aanvullende rollen (Financieel beheerder, Projectleider, Teamlead). Nieuwe rollen zijn toe te voegen zonder te programmeren.

### 2.1 Rollen

| Rol | Bevoegdheden |
|---|---|
| **Super admin** | Overal bij. Beheert rollen, accounts, systeeminstellingen, koppelingen, beveiliging, prullenbak en logboeken. Alleen een super admin kan een andere super admin aanmaken of verwijderen. |
| **Admin** | Bijna alles: klanten, sales, offertes, contracten, projecten, planning, facturatie, omzet, medewerkers. **Mag niet:** super admins aanpassen/verwijderen · systeeminstellingen en koppelingen (API-sleutels, betalingen) wijzigen · gegevens definitief verwijderen · het logboek wissen · rechten geven die hoger zijn dan de eigen rechten. |
| **Financieel beheerder** (aanvullend) | Facturatie, financiële rapportages, contractbedragen. |
| **Teamlead / projectleider** | Verdeelt werk, keurt uren en opleveringen goed, ziet de teamplanning. Ziet **geen** bedrijfsomzet, alleen budgetten van eigen projecten. |
| **Medewerker** | Eigen taken, eigen projecten, klantdossiers waaraan hij/zij werkt, agenda, eigen uren. Geen omzet, salarissen of contractbedragen. |
| **Stagiair** | Alleen toegewezen taken en projecten. Geen klantgegevens buiten die taken, geen bedragen. Werk gaat eerst langs de begeleider voordat het naar de klant gaat. Account heeft een einddatum en sluit vanzelf (werk blijft bewaard). |
| **Freelancer / extern** | Tijdelijke toegang tot één of meer projecten; alleen taken en bestanden van die projecten. |
| **Klant (portaal)** | Eigen projecten, opleveringen, goedkeuringen, facturen en gedeelde rapportages. Kan feedback geven en bestanden aanleveren. |

### 2.2 Rechtenmodel

Per onderdeel afzonderlijk instelbaar: **bekijken, aanmaken, bewerken, verwijderen, exporteren, toewijzen, goedkeuren**. Altijd server-side gecontroleerd (niet alleen knoppen verbergen), ook bij directe URL- of API-toegang. Bereik per recht: *alles / eigen team / eigen toewijzing / eigen*.

| Onderdeel | Super admin | Admin | Teamlead | Medewerker | Stagiair |
|---|---|---|---|---|---|
| Klanten | Volledig | Volledig | Beperkt | Beperkt | Alleen via taak |
| Sales / offertes | Volledig | Volledig | Beperkt | — | — |
| Projecten / taken | Volledig | Volledig | Beperkt | Beperkt | Toegewezen |
| Planning / uren | Volledig | Volledig | Eigen team | Eigen | Eigen |
| Bedrijfsomzet | Volledig | Volledig | — | — | — |
| Projectbudgetten | Volledig | Volledig | Eigen projecten | — | — |
| Salarisgegevens | Volledig | — | — | — | — |
| Medewerkers / rollen beheren | Volledig | Beperkt (niet hoger dan eigen) | — | — | — |
| Systeeminstellingen, koppelingen | Volledig | — | — | — | — |
| Tools beheren | Volledig | Volledig | — | — | — |
| Auditlog bekijken | Volledig | Beperkt | — | — | — |
| Definitief verwijderen | Met extra bevestiging + bewaartermijn | — | — | — | — |

Het beveiligingslogboek kan door niemand worden gewist (in fase 1 al op databaseniveau afgedwongen).

### 2.3 Medewerkers

| Naam | Functie | Basisrol | Vakgebied in het systeem |
|---|---|---|---|
| Serena de Leo | Eigenaresse | Super admin | Alles; focus omzet, KPI's, strategie |
| Arshed al Sawad | Mede-eigenaar & dronepiloot | Super admin | Bedrijfsbeheer + drone; **ontvangt losse uren ter verwerking** |
| Glenn Mulder | Webdesigner & AI-specialist | Admin | Websites, onderhoud, hosting/domeinen, AI |
| Rianne Schaper | Online marketeer & fotograaf | Medewerker + aanvullende rol *Teamlead marketing* | Marketing, fotoshoots, beeldbank |
| Remke Huisman | Online marketeer | Medewerker | SEO, social, maandrapportages |
| Isabel Redelaar | Grafisch vormgever | Medewerker | Ontwerpopdrachten, huisstijlen, drukwerk |
| Julia Bolk | Content creator | Medewerker | Contentkalender, opnames, montage |
| Isa van der Laan | Content creator | Medewerker | Contentkalender, opnames, montage |
| Dean Vermaas | Advertising specialist | Medewerker (+ recht *campagnebudgetten*) | Campagnes, budgetten, resultaten |
| Stagiair(s) | Flexibel | Stagiair | Toegewezen taken onder begeleiding |

Toevoegen via **Team → Medewerker toevoegen**: naam, functie, rol, vakgebied(en), begeleider (stagiair), uren per week, start- en einddatum → uitnodiging per e-mail. **Geen openbare registratie.**

---

## 3. Persoonlijk dashboard per medewerker

Na inloggen een eigen startpagina, samengesteld uit rol, rechten en toewijzingen. Widgets zijn per persoon aan/uit te zetten.

- **Serena** – omzet (maand/kwartaal/jaar), MRR/ARR, prognoses, nieuwe/verloren klanten, winstgevendheid per klant/project/dienst, pipeline, bezetting, opzegrisico, aflopende contracten, goedkeuringen (offertes, uitgaven, verlof), doelstellingen, "heeft aandacht nodig".
- **Arshed** – managementdashboard + dronewerkplek (vluchten, briefings, locaties, weer en luchtruim als hulpmiddel, vergunningen, apparatuur/accu's, vluchtlogboek, checklists, overdracht beeldmateriaal, resultaat droneopdrachten) + **inbox losse uren**.
- **Glenn** – websiteprojecten met fases, WordPress/Elementor, domeinen/hosting (inkoop/verkoop, verlengingen), SSL/uptime, onderhoud, licenties, support, SEO/GEO-audits, DNS/e-mailmigraties, technische documentatie, AI-promptbibliotheek, commerciële signalen. Wachtwoorden nooit als platte tekst: koppeling met wachtwoordmanager.
- **Rianne** – marketingwerkplek + fotografie + teamlead: planningen, taakverdeling, shoots/shotlists, beeldbank, rapportages controleren, werkdruk team.
- **Remke** – SEO, zoekwoorden, Google Bedrijfsprofielen, social, campagnes, analyses, concurrentieonderzoek, rapportages voorbereiden.
- **Isabel** – ontwerpopdrachten met briefing, versies/revisies, proefdrukken en akkoorden, drukwerkspecificaties en drukkerijen, huisstijlarchief.
- **Julia & Isa** – contentkalender (Idee → Productie → Controle → Akkoord → Publicatie), ideeënbank, scripts, opnameplanning, captions, klantgoedkeuring, afgesproken vs. geleverd, prestaties.
- **Dean** – campagnes per platform, budgetten en uitgaven, KPI's (CPA, ROAS), creatives, A/B-tests, aanvragen bij Isabel/content/Glenn, budgetwaarschuwingen, maandrapportages.
- **Stagiairs** – eigen taken, deadlines, uren, leerdoelen, feedback, evaluaties; gekoppeld aan begeleider; automatische blokkade na einddatum.

---

## 4. Centrale modules

### 4.1 Mijn werk
Taken vandaag/deze week/te laat/zonder deadline, wachten op anderen, ter controle, afspraken, meldingen en @vermeldingen, recent bekeken, eigen uren, notities.

### 4.2 Klanten – volledig klantdossier
Eén record per klant. Tabbladen: Overzicht · Bedrijfsgegevens · Contactpersonen · Diensten · Contracten · Projecten · Taken · Planning · Communicatie · Websites · Marketing · Content · Advertising · Bestanden · Financiën · **Rapportages** · Toegang · Historie · Kansen. Alleen relevante tabbladen worden getoond. Klantgezondheid zichtbaar.

### 4.3 Sales & leads
Fases: nieuw → contact → afspraak → offerte → onderhandeling → akkoord / gestopt. Leaddossier met herkomst, verwachte waarde, opvolgdatum. Verkoopkansen bij bestaande klanten gaan automatisch naar de accountmanager. Bij akkoord wordt een lead klant; een bestaande klant krijgt er een dienst/project bij.

### 4.4 Diensten- en productenbibliotheek
Per dienst: verkoop- en inkoopprijs, geschatte uren, btw, facturatiefrequentie, afdeling, standaard projecttemplate, benodigde klantinformatie.

### 4.5 Offertes en contracten
Offertebouwer (diensten, eigen teksten, AI-hulp, kortingen, opties, eenmalig/terugkerend, termijnen), PDF in huisstijl, versies, digitaal akkoord, automatische opvolging. Na akkoord: contract, project, onboarding, taken, facturatieverzoek. Originele offerte blijft onveranderd bewaard.

### 4.6 Projectmanagement
Eén generieke module met templates (website, huisstijl, fotografie, content, advertising, drone, SEO). Projectleider, team, briefing, budget, urenbudget, fases, afhankelijkheden, revisies, opleveringen, overdrachten tussen vakgebieden.

### 4.7 Takenmanagement
Kanban, lijst, kalender, persoonlijk. Verantwoordelijke + betrokkenen, prioriteit, deadline, geschatte/geregistreerde tijd, subtaken, checklist, opmerkingen, afhankelijkheden, goedkeuring, terugkerende taken.

### 4.8 Planning, capaciteit en uren
Bedrijfs- en persoonlijke agenda, capaciteit per medewerker, verlof, timer en handmatige invoer, declarabel/niet-declarabel, urencontrole, budgetwaarschuwingen.

**Losse uren (nieuw).** Iedere urenregel wordt bij registratie ingedeeld:

| Soort | Voorbeeld | Gevolg |
|---|---|---|
| Binnen contract/abonnement | Maandelijks SEO-pakket | Telt tegen contracturen |
| Binnen vaste projectprijs | Website voor vaste prijs | Telt tegen projectbudget |
| Niet-declarabel | Intern overleg | Alleen kostprijs |
| **Los / meerwerk** | Extra wijziging buiten afspraak, los klusje | **Komt in de inbox "Losse uren" bij Arshed** |

Arshed (instelbaar: standaardontvanger = Arshed, vervanger instelbaar) keurt per regel: *factureren* (→ facturatieverzoek), *onder contract laten vallen*, *niet factureren* of *terugsturen met vraag*. Ook uren boven een contracttegoed worden automatisch losse uren. Status: open → verwerkt → gefactureerd. Alles gelogd.

### 4.9 Klantonboarding
Automatisch traject op basis van afgenomen diensten (Meta Business, Google Ads/Analytics/Search Console, Bedrijfsprofiel, hosting, logo's, teksten…). Klantchecklist met uitleg; intern zichtbaar wat ontbreekt en wat een project blokkeert.

### 4.10 Support- en wijzigingsverzoeken
Via formulier/portaal. Onderscheid: binnen contract · garantie · storing · meerwerk (eerst prijsopgave). Meerwerkuren lopen via de losse-urenstroom.

### 4.11 Bestanden, feedback en goedkeuringen
Centrale bestanden met versies en rechten. Feedback en akkoord gekoppeld aan **één specifieke versie**. Externe opslag voor grote foto/video.

### 4.12 Financiën
Bedrijfsmanagement, geen boekhoudpakket: omzet per maand/klant/dienst/vakgebied, MRR/ARR, facturatieverzoeken (open → gefactureerd → betaald), factuurstatus uit boekhouding, inkoopkosten, kostprijs uren, winstgevendheid, prognoses, meerwerk, verlengingen. Omzet, offertewaarde, gefactureerd en ontvangen blijven aparte begrippen. Advertentiebudgetten van klanten zijn geen omzet.

### 4.13 Personeel
Onboarding, uren, verlof, stagebegeleiding, evaluaties, doelen, trainingen, apparatuur. Vertrouwelijke gegevens gescheiden; geen medische gegevens.

### 4.14 Kennisbank
Procedures, handleidingen, vergaderingen, besluiten, templates – koppelbaar aan projecttemplates, taken en vakgebieden.

### 4.15 AI-omgeving
AI in de werkprocessen (samenvatten, offerteteksten, briefings, SEO-voorstellen, captions, rapportageteksten, taakvoorstellen, knelpunten signaleren, kennisbankvragen). Alleen gegevens die de gebruiker zelf mag zien. **Voert nooit zelf iets uit zonder akkoord.**

### 4.16 Klantrapportages bouwen en delen (nieuw)
- **Rapportagebouwer** met sjablonen per dienst (SEO, social, advertising, website/onderhoud, maand/kwartaal/jaar).
- **Blokken:** kerncijfers, grafieken, tabellen, tekst, uitgevoerde werkzaamheden (automatisch uit taken/uren), vergelijking vorige periode, doelen vs. resultaat, AI-samenvatting als concept.
- **Data:** in fase 11 handmatig/CSV en uit eigen systeemgegevens; vanaf fase 16 automatisch uit Google Analytics, Search Console, Google Ads, Meta.
- **Controle:** concept → ter controle (bijv. Rianne keurt marketingrapportages) → goedgekeurd → gedeeld. Versies blijven bewaard.
- **Delen:** in het klantportaal, als PDF in huisstijl, of via een beveiligde deellink met verloopdatum en optionele toegangscode; inzichtelijk wanneer de klant het heeft geopend.
- **Planning:** terugkerende rapportages genereren automatisch een concept + taak.

### 4.17 Tools (nieuw)
Externe hulpmiddelen (qr.deleomedia.nl, transfertool, …) draaien zelfstandig door, maar zijn in het menu onder **Tools** opgenomen. Beheerders voegen tools toe/wijzigen ze in Instellingen (naam, https-link, icoon, volgorde, zichtbaar). Later uitbreidbaar met zichtbaarheid per rol en, waar de tool het ondersteunt, single sign-on of een API-koppeling (bijv. QR-codes per klant tonen in het klantdossier).

---

## 5. Samenwerking tussen vakgebieden
Sales & offerte → onboarding → project met team → fotografie (Rianne) / vormgeving (Isabel) / website (Glenn) → interne kwaliteitscontrole → klantakkoord & livegang → online marketing (Rianne & Remke) en advertising (Dean) → doorlopende dienstverlening en rapportages. Overdrachten leveren automatisch meldingen en vrijgegeven vervolgtaken op.

## 6. Automatiseringen
"Wanneer → voorwaarden → actie". Voorbeelden: nieuwe lead → opvolgtaak · offerte geaccepteerd → klant, project, onboarding · nieuwe maand → terugkerende taken + conceptrapportages · urenbudget bijna op → projectleider · **losse uren geregistreerd → Arshed** · domein verloopt over 30 dagen → Glenn · contract loopt af → verlengingstaak · advertentiebudget bijna op → Dean · stage voorbij → account blokkeren. Aan/uit te zetten, met uitvoeringslogboek en bescherming tegen dubbele uitvoering.

## 7. Navigatie
**Algemeen:** Dashboard, Mijn werk, Agenda, Meldingen · **Commercieel:** Klanten, Sales & leads, Offertes, Contracten, Diensten · **Operationeel:** Projecten, Taken, Teamplanning, Urenregistratie, Support · **Werkplekken:** Webdesign & hosting, SEO & GEO, Online marketing, Advertising, Contentcreatie, Fotografie, Grafische vormgeving, Drone · **Bedrijfsvoering:** Financiën, Rapportages, Team & personeel, Kennisbank, Bestanden · **Tools:** QR-generator, transfertool, … · **Systeem:** AI Workspace, Automatiseringen, Koppelingen, Instellingen, Beveiliging & logboek.

Universele zoekfunctie (Ctrl/⌘ K) op iedere pagina, altijd binnen de rechten van de gebruiker. Gebruikers zien alleen onderdelen waar ze recht op hebben (vanaf fase 2).

---

## 8. Gefaseerde ontwikkeling

Iedere fase wordt volledig afgerond, getest en opgeleverd met een fase-rapport. Er wordt nooit automatisch aan de volgende fase begonnen. **Iedere fase levert direct afgewerkte vormgeving op.**

| Fase | Inhoud | Versie |
|---|---|---|
| 1 | Technisch fundament **+ designsysteem + Tools-sectie** | 1.0 Intern CRM |
| 2 | Authenticatie, rollen en rechten (2FA, uitnodigingen, sessies, auditlog) | |
| 3 | Medewerkers & persoonlijk dashboard | |
| 4 | CRM & klantdossiers | |
| 5 | Takenmanagement | |
| 6 | Projectmanagement & templates | |
| 7 | Planning & urenregistratie **incl. losse-urenstroom naar Arshed** | |
| 8 | Diensten, sales & offertes | 2.0 Operationeel |
| 9 | Contracten & klantonboarding | |
| 10 | Vakgebied-werkplekken (10A web · 10B SEO/marketing · 10C content · 10D vormgeving · 10E advertising · 10F fotografie · 10G drone) | |
| 11 | Bestanden, communicatie, feedback **+ rapportagebouwer en delen met klanten** | |
| 12 | Support & klantportaal (incl. gedeelde rapportages) | 3.0 Compleet |
| 13 | Financiën & managementrapportages (incl. facturatie van losse uren) | |
| 14 | Personeel & kennisbank | |
| 15 | Automatiseringen | 4.0 Intelligent |
| 16 | Externe koppelingen (agenda, e-mail, boekhouding, Trello, Analytics/Search Console/Ads/Meta → automatische rapportagedata, WordPress, hosting, wachtwoordmanager, eventueel tools-API's) | |
| 17 | AI Workspace | |
| 18 | Eindtesten & productieomgeving | |

Acceptatiecriteria per fase staan in het oorspronkelijke masterplan en worden per fase uitgewerkt in `docs/fases/FASE-XX.md`.

---

## 9. Technische uitgangspunten
Zie `docs/ARCHITECTUUR.md` voor de vastgelegde keuzes: Next.js + TypeScript, PostgreSQL met Prisma-migraties, server-side bedrijfslogica en rechtencontrole, bedragen in eurocenten excl. btw, Europe/Amsterdam, append-only auditlog, soft delete met prullenbak, gescheiden omgevingen, back-upstrategie, AVG.

## 10. Designrichtlijnen
Professionele SaaS-uitstraling, rustig, veel overzicht, weinig afleiding. Vaste inklapbare sidebar, compacte bovenbalk, universele zoekfunctie, kruimelpaden, compacte tabellen, statuslabels (altijd tekst + kleur), licht/donker, volledig responsive. Eén visuele taal voor alle vakgebieden. Alle kleuren via design tokens in `src/app/globals.css` – zodra het officiële logo en de huisstijlkleuren van De Leo Media beschikbaar zijn, worden die daar op één plek doorgevoerd.

## 11. Ontwikkelprincipes (vast)
Modulair en gefaseerd · alleen de opgedragen fase · geen nepfunctionaliteit of permanente fictieve dashboards · alle gegevens persistent · laad-, leeg-, succes- en foutstatussen · beveiliging in interface én server · gecontroleerde migraties, geen dataverlies · responsive · geen geheimen onbeveiligd · technische keuzes documenteren · changelog bijhouden · fase alleen afgerond als de acceptatiecriteria gehaald zijn.
