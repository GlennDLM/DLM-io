# Fase 12B – Hosting en domeinbeheer

**Masterplan:** v2 fase 12 (vakgebied-werkplekken), subfase 12B Hosting & domeinen (§17.1).
**Status:** gebouwd, wacht op goedkeuring voor livegang.

**Opleverdoel:** één inventaris van alle hosting, domeinen, e-maildiensten en licenties. Per post zie je bij welke klant hij hoort, waar hij gehost wordt, wanneer hij verlengd wordt en wat hij kost en oplevert. Een verlenging gaat niet meer ongemerkt voorbij.

## 1. Inventarisatie
- **Werkplekken** bestond al (fase 12A). Hosting & domeinen stond daar als "Gepland · fase 12B".
- **Er was nog geen hostinginventaris.** Websites (12A) hebben alleen een adres. Een domein koppel je nu aan een website, zodat de gegevens niet dubbel staan.
- **Hergebruikt:**
  - klanten en klantbereik (fase 4), taken en meldingen (fase 5);
  - facturatieverzoeken (fase 7): een verlenging maakt een gewoon facturatieverzoek aan, zichtbaar bij Losse uren → Facturatie;
  - de periodes van contracten (maand, kwartaal, jaar, eenmalig, fase 10);
  - de dagelijkse cron (fase 10–12A);
  - prullenbak, auditlog en CSV-hulpfuncties (fase 4).

## 2. Gebouwd

### Inventaris (`/werkplekken/hosting`)
- **Soorten:** hosting, domein, e-mail, licentie (bijv. plugin- of themalicentie) en overig.
- **Statussen:**
  - in voorbereiding;
  - actief;
  - opgezegd (loopt tot de verlengdatum);
  - beëindigd.
- **Tellers:**
  - lopende posten en domeinen;
  - verlenging binnenkort (binnen de herinneringstermijn van de post);
  - verlopen, actie nodig;
  - SSL- of bereikbaarheidsproblemen;
  - omzet per maand;
  - marge per maand (alleen met `financien.bekijken`).
- **Tabel met filters:**
  - lopend / alle / per status;
  - soort, leverancier en klant (of "Intern");
  - mijn posten;
  - signalen "verlenging nodig" en "controle-probleem";
  - zoeken.
- **Toevoegen** via de knop, **+ Nieuw → Nieuw domein of hosting**, de klantkaart of de websitepagina (12A).

### Post (`/werkplekken/hosting/<id>`)
- **Gegevens:**
  - soort, klant (of intern), website, "gehost op" / "hoort bij" (bijv. een domein op een hostingpakket);
  - leverancier, pakket, startdatum, verlengdatum en periode;
  - automatisch verlengen, herinnering (dagen vooraf), verantwoordelijke en notities.
- **Domeinnamen worden genormaliseerd:**
  - `https://www.Voorbeeld.nl/pagina` wordt `www.voorbeeld.nl`;
  - internationale domeinen worden omgezet naar punycode.
  - Een actief domein kan maar één keer in de inventaris staan.
- **Verlenging vastleggen:** de verlengdatum schuift één periode op. Met één vinkje maak je meteen een facturatieverzoek aan voor de verkoopprijs, met periode en omschrijving.
- **Statusknoppen:**
  - opzeggen (de post loopt door tot de verlengdatum en wordt daarna automatisch beëindigd);
  - opzegging intrekken;
  - nu beëindigen;
  - weer actief maken.
- **Op deze hosting / gekoppeld:** de domeinen, e-mail en licenties die bij een pakket horen. "Koppelen" maakt een nieuwe post die meteen gekoppeld is.
- **SSL en bereikbaarheid (alleen domeinen):**
  - certificaat geldig tot en uitgever;
  - HTTP-status en reactietijd;
  - de foutmelding in gewoon Nederlands;
  - knop **Nu controleren**.
- **Bedragen (excl. btw):**
  - verkoopprijs;
  - inkoopprijs, marge en het bedrag per maand (alleen met `financien.bekijken`);
  - de facturatieverzoeken van deze post.
- **Historie:** elke wijziging, verlenging, opzegging en herinnering.

### Verlengingen (`/werkplekken/hosting/verlengingen`)
- De komende 30, 90, 180 of 365 dagen, per maand gegroepeerd.
- Bovenaan staat **Verlopen, actie nodig**: posten waarvan de datum voorbij is en die niet automatisch verlengen.

### Per klant (`/werkplekken/hosting/klanten`, alleen met `financien.bekijken`)
- Per klant: aantal posten (waarvan domeinen), omzet, kosten en marge per maand (met percentage). Interne posten staan apart als eigen kosten.
- Totalen per maand en per jaar.
- Ontbreekt een inkoop- of verkoopprijs, dan staat er een waarschuwing. Er wordt nooit een bedrag verzonnen.
- Jaarbedragen worden door 12 gedeeld, kwartaalbedragen door 3. Eenmalige posten tellen niet mee.

### Importeren (`/werkplekken/hosting/importeren`)
- CSV (puntkomma of komma) uploaden of plakken, maximaal 1000 regels.
- Nederlandse kolomnamen; een voorbeeld staat op de pagina.
- De klant moet exact overeenkomen met een klantnaam binnen je bereik; leeg betekent intern.
- Een domein dat al bestaat wordt overgeslagen. Per regel zie je waarom die niet is ingelezen.
- Zonder financiële rechten wordt de inkoopprijs genegeerd (dat wordt gemeld).

### Automatisch (dagelijkse cron)
- **Herinnering:** het opgegeven aantal dagen voor de verlengdatum (standaard 30) komt er een taak "Verlenging <naam>" voor de verantwoordelijke of de maker, met melding. Per verlengdatum is er maar één taak, ook als de cron vaker draait.
- **Automatisch verlengen:** een actieve post met "wordt automatisch verlengd" waarvan de datum voorbij is, schuift door naar de volgende periode.
  - Gemiste periodes worden ingehaald, maximaal 24.
  - Staat **Facturatieverzoek maken bij elke verlenging** aan, dan komt er per periode een facturatieverzoek.
  - Valt de nieuwe datum binnen de herinneringstermijn, dan komt de herinnering in dezelfde run.
- **Opgezegd → beëindigd** zodra de verlengdatum voorbij is.
- **Domeincontrole:**
  - Per run worden maximaal 40 domeinen gecontroleerd die langer dan 20 uur niet zijn gecontroleerd, zes tegelijk.
  - Een melding (ook per e-mail) gaat naar de verantwoordelijke als de toestand verandert naar "SSL verloopt binnen 21 dagen" of "probleem". Bij herstel komt er geen e-mail.

### Elders in de Workspace
- **Klantkaart → tabblad Hosting & domeinen:** alle posten van de klant met het totaal per maand en een knop om toe te voegen.
- **Websitepagina (Webdesign):** het blok "Hosting en domeinen" met de gekoppelde posten.
- **Losse uren → Facturatie:** facturatieverzoeken uit hosting tonen een link naar de post.
- **Prullenbak:** herstellen kan; een domein dat inmiddels opnieuw is aangemaakt, wordt niet dubbel hersteld.

## 3. Rechten
Nieuwe module `hosting` met de acties bekijken, aanmaken, bewerken, verwijderen en herstellen, met bereik:

| Rol | Rechten | Bereik |
|---|---|---|
| Beheerder | alles | alles |
| Teamlead | bekijken, aanmaken, bewerken | team |
| Projectleider | bekijken | toegewezen |
| Medewerker | bekijken, aanmaken, bewerken | vakgebied |

- **"Eigen"** posten: je bent verantwoordelijke of maker. Bij de andere bereiken komen daar de posten van klanten binnen je klantbereik bij.
- **Interne posten** (zonder klant) zie je alleen als ze van jou zijn, of met bereik "alles".
- **Inkoopprijs, marge en het overzicht per klant** vragen `financien.bekijken`. Zonder dat recht zie je alleen de verkoopprijs.
  - Een inkoopprijs meesturen wordt op de server geweigerd.
  - Bewerken laat de bestaande inkoopprijs ongemoeid.
- Alles wordt op de server gecontroleerd. Een post buiten je bereik geeft 404.
- **Inloggegevens van registrars, hostingpanelen en mailboxen worden nergens opgeslagen.** Het formulier en de importpagina zeggen dat ook; gebruik de wachtwoordmanager.

## 4. Veiligheid van de domeincontrole
- De controle maakt alleen verbinding met openbare IP-adressen. Een domein dat naar een intern of gereserveerd adres wijst, wordt niet gecontroleerd ("Domein wijst naar een intern adres"). Zo kan niemand via een domeinnaam het interne netwerk laten aanroepen.
- De verbinding gaat naar het opgezochte IP-adres zelf, met de domeinnaam als servernaam. Een tweede DNS-antwoord kan dus niet alsnog naar binnen wijzen.
- **Gecontroleerd worden:**
  - het certificaat: geldigheid, uitgever en of het bij de domeinnaam hoort;
  - één GET-verzoek naar `/` met een time-out van 8 seconden.
  - Er worden geen gegevens van de website opgeslagen behalve de status en de reactietijd.

## 5. Database
- **Migratie `20261215090000_hosting`** (alleen toevoegen):
  - enums `HostingKind` en `HostingStatus`;
  - tabellen `hosting_assets` en `hosting_events`;
  - kolom `hosting_asset_id` op `invoice_requests`;
  - rechten voor de bestaande rollen (`ON CONFLICT DO NOTHING`).
- Bestaande gegevens veranderen niet.

## 6. Bewust nog niet gebouwd
- **Koppelingen met registrars of hostingproviders** (TransIP, Antagonist enz.): er is geen API gekoppeld. Verlengdatums en prijzen vul je zelf in of importeer je via CSV.
- **Echte uptime-monitoring met minutenintervallen:** de controle draait één keer per dag. Voor storingsmeldingen binnen minuten is een externe monitor nodig.
- **Automatisch factureren:** de Workspace maakt een facturatieverzoek. Het echte factureren volgt in de financiële fase.
  - "Facturatieverzoek bij elke verlenging" staat standaard **uit**. Zo wordt niets dubbel gefactureerd als hosting al in een contract (fase 10) zit.
- **SEO en GEO:** fase 12C.

## 7. Tests
- **Unittests** (`tests/hosting.test.ts`, 7 tests):
  - bedrag per maand;
  - volgende periode (einde maand, schrikkeljaar);
  - verlengstatus;
  - controlestatus;
  - domeinnaam normaliseren (incl. punycode);
  - openbare en interne IP-adressen (IPv4 en IPv6);
  - CSV-import met Nederlandse kolomnamen en foutregels.
- **E2E** (`tests/e2e/hosting.mjs`, 14 stappen):
  1. klant;
  2. werkplek beschikbaar;
  3. hostingpakket met validatie, verkoop, inkoop en marge;
  4. domein gekoppeld aan het pakket, genormaliseerd; dubbel en ongeldig worden geweigerd;
  5. SSL-controle;
  6. verlenging met facturatieverzoek (zichtbaar bij Losse uren);
  7. opzeggen;
  8. overzicht, filters, verlengingen en marge per klant (omrekening per maand);
  9. CSV-import met overgeslagen regels;
  10. klantkaart;
  11. dagelijkse cron (verlengen, facturatieverzoek, herinneringen; tweede keer niets dubbel);
  12. rechten voor medewerkers (verkoop zichtbaar, geen inkoop/marge, geen interne posten van anderen, 404 op het overzicht per klant);
  13. prullenbak en herstellen;
  14. mobiel zonder horizontale scroll (nu ook inhoud die binnen de pagina wordt afgesneden).
- **Webdesign-test:** de controle op geplande werkplekken is niet meer vast aan 12B.

## 8. Na livegang controleren
- **Niets nieuws in te stellen.** De controles draaien mee met de bestaande dagelijkse cron (`CRON_SECRET`, al ingesteld) en hebben uitgaand internet nodig; dat heeft Vercel.
- Importeer de bestaande domeinenlijst via Werkplekken → Hosting & domeinen → Importeren.
- Kijk de dag erna bij een paar domeinen of de SSL-controle is gevuld.
- Zet "Facturatieverzoek bij elke verlenging" alleen aan bij posten die niet al via een contract worden gefactureerd.
