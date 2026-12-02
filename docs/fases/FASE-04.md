# Fase 4 – CRM en klantdossiers

**Masterplan:** v2 §7 (CRM en klantbeheer), §4 (rechten per bereik), §36 fase 4.
**Status:** goedgekeurd en live (2 december 2026).

## 1. Inventarisatie
- Na fase 3 waren er medewerkers, afdelingen en vakgebieden, maar nog geen klanten.
- De rechten voor klanten (`klanten.bekijken`, `.aanmaken`, `.bewerken`, `.verwijderen`, `.herstellen`, `.exporteren`, `.toewijzen`) stonden al in de rollen. Het bereik werd nog nergens toegepast.
- Ctrl+K doorzocht alleen onderdelen en tools.

## 2. Gebouwd

### Klantenoverzicht (`/klanten`)
- **Tabel:** naam, klantnummer, plaats, branche, status, klantgezondheid, accountmanager, primaire contactpersoon, laatste contactmoment en tags.
- **Zoeken** op naam, statutaire naam, klantnummer (`K-0012` of `12`), plaats, KvK-nummer, website, e-mail en contactpersoon. Bij een volledige naam ("jan de vries") moet ieder woord ergens voorkomen.
- **Filters:** status, gezondheid (ook "nog geen score"), accountmanager ("Mijn klanten", "Zonder accountmanager" of een collega) en tag.
- **Filters in de URL.** Een gefilterde lijst kun je dus delen, en de export gebruikt precies dezelfde selectie. Er zijn 50 klanten per pagina.
- **Snel aanmaken:** "Nieuwe klant" staat ook in het "+ Nieuw"-menu bovenin.

### Klantkaart (`/klanten/[id]`)
- **Kop:** klantnummer, status, gezondheid, plaats, website, telefoon en e-mail (klikbaar), plus de knoppen Bewerken en Verwijderen (alleen met de juiste rechten).
- **Tabbladen:**

| Tabblad | Inhoud |
|---|---|
| Overzicht | Accountmanager, betrokken medewerkers, primaire contactpersoon, klant sinds, herkomst, tags, interne opmerkingen, klantgezondheid en recente activiteit |
| Bedrijfsgegevens | Alle bedrijfsgegevens, extra vestigingen en extra websites |
| Contactpersonen | Kaarten met rol, beslissingsbevoegdheid, contactgegevens, voorkeur en verantwoordelijkheden |
| Communicatie | Interne notities en contactmomenten (telefoon, afspraak, e-mail), vast te pinnen en te filteren |
| Historie | Het volledige klantlogboek |

- **Tabbladen van latere fases** (diensten, projecten, uren, financiën enz.) worden pas getoond als die onderdelen bestaan. Er zijn dus geen lege tabbladen (masterplan §7.3).

### Klantgegevens (masterplan §7.1)
- **Velden:**
  - bedrijfsnaam, statutaire naam, klantnummer (automatisch, `K-0001`), branche;
  - KvK-nummer (8 cijfers gecontroleerd) en btw-nummer (formaat gecontroleerd);
  - adres, postcode (wordt `1234 AB`), plaats, land;
  - website (wordt `https://…`; alleen http/https), algemeen telefoonnummer en e-mailadres;
  - accountmanager, betrokken medewerkers, klant sinds, herkomst, klantstatus, tags en interne opmerkingen.
- **Meerdere vestigingen en websites** per klant.
- **Klantstatussen:** Prospect, Actief, Projectklant, Gepauzeerd en Oud-klant.
- **Een klant bestaat maar één keer.** Een zelfde naam (hoofdletterongevoelig) of hetzelfde KvK-nummer wordt geweigerd met een verwijzing naar de bestaande klant. "Toch aanmaken" kan alleen bij een nieuwe klant, als het echt een andere is.

### Contactpersonen (masterplan §7.2)
- **Gegevens:** naam, functie, e-mail, telefoon, verantwoordelijkheden, communicatievoorkeur, beslissingsbevoegdheid (geen / adviseert / beslist) en notities.
- **Rollen:** primair, financieel, marketing en "mag werk goedkeuren". Per klant is er hooguit één primaire contactpersoon; de eerste contactpersoon wordt dat automatisch.
- **Overzicht `/klanten/contactpersonen`:** alle contactpersonen binnen je bereik, met zoeken en een rolfilter (bijvoorbeeld iedereen die werk mag goedkeuren).
- **Verwijderen is zacht:** vastgelegde contactmomenten met die persoon blijven bewaard.

### Klantgezondheid (masterplan §7.4)
- **Handmatige score** (Goed / Aandacht / Risico). Een reden is verplicht en blijft zichtbaar, met wie de score gaf en wanneer.
- **Feitelijke signalen ernaast:**
  - laatste contactmoment (oranje na 45 dagen, rood na 90 dagen bij actieve klanten);
  - geen primaire contactpersoon;
  - geen accountmanager;
  - de klant is gepauzeerd.
- **Meer signalen** (achterstallige taken, openstaande facturen, contractverlengingen) komen met de fases waarin die gegevens ontstaan. Er worden geen signalen verzonnen.
- **Dashboardwidget "Mijn klanten":** de klanten waar je accountmanager of betrokken bent, plus klanten binnen je bereik die aandacht vragen, met de reden.

### Klantlogboek (masterplan §7.5)
- **Automatisch vastgelegd:**
  - klant aangemaakt (ook via import);
  - statuswijziging (van → naar);
  - accountmanager of betrokken medewerkers gewijzigd;
  - gegevens bijgewerkt;
  - contactpersoon toegevoegd, bijgewerkt of verwijderd;
  - vestiging of website toegevoegd of verwijderd;
  - contactmoment vastgelegd ("Telefoongesprek met Jan de Vries vastgelegd");
  - klantgezondheid met reden;
  - verwijderd en hersteld.
- **Leesbaar voor iedereen met toegang tot de klant.** Daarnaast schrijft iedere wijziging (met de gewijzigde velden van → naar) naar het onwijzigbare auditlog uit fase 2.

### CSV-import en -export
- **Export:** volgt de actieve filters en het eigen bereik. Het bestand gebruikt een puntkomma als scheidingsteken en een BOM, zodat Excel het met accenten goed opent. Waarden die met `=`, `+`, `-` of `@` beginnen worden onschadelijk gemaakt (CSV-injectie). Iedere export komt in het auditlog.
- **Import in twee stappen:**
  1. Bestand kiezen. Er wordt eerst alleen gecontroleerd en nog niets opgeslagen. Je ziet per regel of hij nieuw is, al bestaat of een fout bevat (met de reden).
  2. Importeren. Alleen de nieuwe regels worden aangemaakt.
- **Het bestand:** puntkomma, komma of tab, met kopregel. Kolomnamen worden ook herkend in veelvoorkomende varianten (Naam, Woonplaats, KvK …). Er is een downloadbaar sjabloon. Maximaal 2 MB en 2000 regels.
- **Bestaande klanten worden nooit overschreven.** Een contactpersoon in het bestand wordt de primaire contactpersoon. De accountmanager wordt herkend op e-mailadres of naam.

### Universele zoekfunctie
- **Ctrl+K** vindt nu ook klanten en contactpersonen, via `/api/zoeken`. Dat gebeurt aan de serverkant en altijd binnen je eigen rechten.

### Rechten per bereik (masterplan §4)

| Bereik | Welke klanten |
|---|---|
| Alles | alle klanten |
| Vakgebied | toegewezen + klanten waar een collega met een gedeeld vakgebied accountmanager of betrokken is |
| Team | toegewezen + klanten waar een afdelingsgenoot accountmanager of betrokken is |
| Toegewezen | klanten waar je accountmanager of betrokken medewerker bent |
| Eigen | klanten waar je accountmanager bent of die je zelf hebt aangemaakt |

- **Overal toegepast:** het bereik geldt in het overzicht, op de klantkaart (daarbuiten volgt een 404), in de export (de doorsnede van het export- en het kijkbereik), in de zoekfunctie, in de dashboardwidget en in iedere serveractie.
- **Toewijzen** (accountmanager en betrokkenen kiezen) vereist `klanten.toewijzen`. Wie dat recht niet heeft en toch een klant aanmaakt, wordt zelf accountmanager.
- **Notities:** alleen de auteur of iemand met verwijderrechten kan een notitie verwijderen.
- **Prullenbak:** verwijderde klanten zijn te herstellen via Instellingen → Prullenbak. Definitief verwijderen volgt de regels uit fase 2: een apart recht, na 30 dagen en met getypte bevestiging.

## 3. Gevonden en opgelost tijdens het testen
- **Zoeken op een volledige naam vond niets.** Voor- en achternaam staan apart opgeslagen. Nu moet ieder woord ergens voorkomen.
- **Filters wissen en direct opnieuw filteren** kon de oude zoekterm terugzetten. De filters rekenen nu altijd vanaf de actuele URL.
- **Paginatitels lekten namen** (beveiliging):
  - De titel van een klantkaart haalde de klantnaam op zonder bereikcontrole. Een medewerker kon zo de naam van een niet-toegewezen klant zien in de browsertitel, en kreeg status 200 in plaats van 404.
  - Bij medewerkerprofielen (fase 3, live) lekte op dezelfde manier de naam van voorbereide profielen.
  - Beide titels gebruiken nu dezelfde controle als de pagina.

## 4. Database
Migratie `crm_klantdossiers` (alleen nieuwe tabellen, er verandert niets aan bestaande gegevens):
- **`clients`:** met `number` (oplopend klantnummer), status, gezondheid, tags, soft delete en verwijzingen naar accountmanager, aanmaker en wie de gezondheid wijzigde.
- **`client_members`:** betrokken medewerkers.
- **`client_contacts`:** met soft delete.
- **`client_locations`** en **`client_websites`**.
- **`client_notes`:** notities en contactmomenten, met soft delete.
- **`client_events`:** het klantlogboek.
- **Enums:** `ClientStatus`, `ClientHealth`, `DecisionAuthority` en `ClientNoteType`.

## 5. Tests
- `npm test`: **28 unit-tests geslaagd**, waarvan 10 nieuw voor het CRM: klantnummers, tags, websites, CSV heen en terug, CSV-injectie, andere kopnamen, datums, statusherkenning en gezondheidssignalen.
- `tests/e2e/klanten.mjs` (nieuw): **14/14**:
  1. klant aanmaken met validatie;
  2. dubbele klant geweigerd;
  3. contactpersoon met rollen;
  4. contactmoment in logboek en signaal;
  5. gezondheid met verplichte reden;
  6. statuswijziging in de historie;
  7. CSV-import met controle (dubbel en fout overgeslagen);
  8. zoeken en filteren;
  9. export volgt het filter;
  10. Ctrl+K;
  11. contactpersonen met rolfilter;
  12. **medewerker ziet alleen toegewezen klanten** (404 op andere, export en zoeken binnen bereik);
  13. prullenbak en herstellen;
  14. mobiel zonder horizontale scroll.
- `tests/e2e/auth.mjs` (fase 2), `tests/e2e/team.mjs` (fase 3) en `tests/e2e/smoke.mjs` (fase 1): allemaal geslaagd.

## 6. Beperkingen en openstaande punten
1. **Logo per klant (§7.1)** is nog niet gebouwd. Dat komt bij bestanden (fase 13) of eerder als je het wilt.
2. **Automatische gezondheidsscore** op instelbare criteria (§7.4) volgt zodra er taken, facturen en contracten zijn. Nu is de score handmatig, met feitelijke signalen ernaast.
3. **E-mail en agenda in het klantlogboek** komen via koppelingen (fase 18).
4. **Bijwerken via import** (bestaande klanten aanvullen) zit er bewust niet in, om onbedoeld overschrijven te voorkomen.

## 7. Livegang
1. Voeg de branch `fase-4-crm` samen met `main`. De migratie draait automatisch en voegt alleen tabellen toe.
2. Importeer je bestaande klantenlijst via **Klanten → Importeren**. Download eventueel eerst het sjabloon.

## Uitbreiding: team bij de klant (rollen per klant)

Op verzoek, na de livegang van fase 4:
- **Kaart "Team bij deze klant"** op het tabblad Overzicht: wie doet wat voor deze klant.
- **Per teamlid:**
  - één of meer **vakgebieden**, getoond in de vaste dienstkleur (social & advertising roze, web blauw, content & branding oranje);
  - en/of een **vrije rol**, bijvoorbeeld "Strateeg".
- **De accountmanager** staat bovenaan en kan zelf ook vakgebieden krijgen (bijv. Rianne: Social media en Grafische vormgeving).
- **Betrokkenen beheer je hier**, niet meer in het klantformulier. Daarvoor is `klanten.toewijzen` nodig, binnen het eigen bereik.
- **Klantlogboek en auditlog:** toevoegen, wijzigen en verwijderen worden vastgelegd ("Dean Vermaas toegevoegd aan het team: Advertising").
- **Vakgebied verwijderen:** dat kan niet zolang het nog in een klantteam gebruikt wordt.
- **Migratie `rollen_per_klant`:** voegt de kolom `client_members.role` en de tabel `client_member_disciplines` toe. Bestaande betrokkenen blijven staan.
- **Test:** `tests/e2e/klanten.mjs` heeft nu 15 stappen. Stap 6b controleert vakgebieden, de verplichte keuze, de vrije rol en de vastlegging in het logboek.
