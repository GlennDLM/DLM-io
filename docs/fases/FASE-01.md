# Fase 1 – Technisch fundament en definitief designsysteem

**Masterplan:** versie 2 (20 fases), §36 fase 1.
**Status:** afgerond. Akkoord van de opdrachtgever op 1 december 2026. Daarna is de huisstijl doorgevoerd (zie §9).

## 1. Inventarisatie
Ik ben uitgegaan van het fundament uit de eerste oplevering (v0.1.0). Ten opzichte van masterplan v2 ontbraken nog:
- de nieuwe menu-indeling (§33);
- een aantal designcomponenten (§2.2);
- meldingencentrum, gebruikersmenu, snelle acties en persoonlijke voorkeuren (§2.3);
- visuele ontwerpen voor dashboard, klantkaart, tabellen, formulieren en projectpagina's.

Die zijn nu toegevoegd.

## 2. Gebouwde functionaliteit

### Applicatiestructuur (§2.3)
- **Sidebar:** vast en inklapbaar, met inklapbare secties. Alle standen worden onthouden.
- **Menu:** de volledige indeling uit §33, in 8 secties. Modules die nog niet gebouwd zijn tonen hun fase (bijv. "F12C") en openen een duidelijke "gepland"-pagina.
- **Tools:** een eigen menusectie met beheerbare externe tools, waaronder qr.deleomedia.nl.
- **Bovenbalk:**
  - universele zoekfunctie (Ctrl/⌘ K);
  - knop **Nieuw** voor snelle acties. Acties die nog niet bestaan, zoals "Losse uren registreren", staan zichtbaar uitgeschakeld met hun fase;
  - **meldingencentrum** met een eerlijke lege toestand: meldingen komen vanaf fase 5;
  - **gebruikersmenu** met persoonlijke voorkeuren: thema (systeem, licht of donker) en geplande modules tonen of verbergen.
- **Overig:** kruimelpaden en een omgevingslabel.

### Designsysteem (§2.2)
Alle componenten staan in `src/components/ui/` en zijn te bekijken op `/ontwerp`:
- **Bediening en formulieren:** knoppen (4 varianten, 2 maten, laadstatus), formuliervelden met label, hint en fout, selectievelden, checkbox en schakelaar, zoekveld, filterknoppen, filterbalk en gesegmenteerde keuze.
- **Popups en navigatie:** dropdownmenu met toetsenbordbediening, modal, zijpaneel, bevestigingsvenster, tabbladen (toetsenbord en mobiel scrollend) en tooltip.
- **Weergave van gegevens:** statuslabels, avatars, voortgangsbalk, kaart, kerncijfertegel, dashboardwidget, tabel, lege toestand, skeleton en meldingen (toasts).
- **Grafieken:** lijngrafiek met crosshair-tooltip, staafgrafiek en sparkline.
  - Het palet is gevalideerd op kleurenblindheid in licht én donker thema.
  - Er is één y-as, een legenda en altijd een tabelweergave.
  - Ontbrekende gegevens worden niet als nul getoond.
  - De grafieken schalen mee met de breedte, zodat tekst leesbaar blijft.

### Visuele ontwerpen (`/ontwerp`)
Deze pagina is alleen zichtbaar in de ontwikkel- en testomgeving en draagt een duidelijke vermelding "fictieve gegevens" (regel 10). Hij bevat:
1. **Componenten:** alle bouwstenen, interactief.
2. **Dashboard (Serena):** kerncijfers met trend, omzetontwikkeling (omzet versus MRR), "Heeft aandacht nodig", teamcapaciteit, inbox losse uren van Arshed en nieuwe klanten per maand.
3. **Klantkaart:** kop met status en diensten, tabbladen, klantgezondheid met zichtbare redenen, verantwoordelijk team, contactpersonen en klantlogboek.
4. **Tabel & filters:** klantenlijst met werkende zoekfunctie, filters, lege toestand en kolommen die op mobiel verdwijnen.
5. **Formulier:** "Losse uren registreren" met de velden uit §16.1 en het statusverloop uit §16.5.
6. **Projectpagina:** projectkop, fasebalk, takenbord, urenbudget en volgende mijlpaal.

### Al eerder gebouwd en behouden
- Instellingen (bedrijfsgegevens) met wijzigingshistorie.
- Toolbeheer.
- Auditlog dat alleen kan groeien (afgedwongen door een databasetrigger).
- Soft delete.
- Nederlandse opmaak.
- Foutpagina's en echte 404's.
- `/api/health`.

## 3. Database
Geen wijzigingen ten opzichte van de migratie `fundament`. Bestaande gegevens zijn behouden.

## 4. Nieuwe en gewijzigde bestanden
- **Nieuw:**
  - `src/components/ui/`: dropdown-menu, modal (modal en zijpaneel), tabs, tooltip, controls, avatar, progress, widget, chart en use-dismiss;
  - `src/components/layout/`: preferences en topbar-menus;
  - `src/app/(app)/ontwerp/`: page, showcase en demo-data;
  - `docs/archief-masterplan-v1.md`.
- **Gewijzigd:**
  - `src/lib/navigation.ts` (indeling v2 en 20 fases) en `src/lib/icons.ts`;
  - sidebar en app-shell;
  - `globals.css` (grafiektokens);
  - `confirm-dialog.tsx` (toegankelijke naam);
  - `middleware.ts`;
  - instellingenpagina (anker `#tools`);
  - `docs/MASTERPLAN.md` (v2), `docs/ARCHITECTUUR.md` en deze oplevering.
- **Verwijderd:** `theme-toggle.tsx`; het thema zit nu in het gebruikersmenu.

## 5. Tests en resultaten
- `npm run typecheck`, `npm run lint` en `npm run build`: **geslaagd**.
- `npm test`: 7 unit-tests: **geslaagd**.
- `tests/e2e/smoke.mjs` (Playwright, op de productiebuild): **alle 14 controles geslaagd**:
  1. dashboard met tool in het menu;
  2. geplande module;
  3. zoekfunctie;
  4. validatie per veld, waarbij invoer behouden blijft;
  5. opslaan wordt bewaard, genormaliseerd en gelogd;
  6. tool toevoegen;
  7. tool verwijderen;
  8. snelle acties en meldingencentrum;
  9. thema- en menuvoorkeuren;
  10. voorkeuren blijven bewaard na herladen;
  11. alle ontwerptabbladen, inclusief filters en lege toestand;
  12. modal en zijpaneel openen en sluiten met Esc;
  13. mobiel zonder horizontale scroll, ook voor de ontwerppagina;
  14. 404-status.
- **Grafiekpalet:** gecontroleerd met de validator in licht en donker thema. Alle harde controles slagen. In licht thema liggen twee kleuren onder 3:1 contrast; de verplichte compensatie (legenda en tabelweergave) is aanwezig.
- **Gevonden en opgelost:**
  - dialogen hadden geen toegankelijke naam voor schermlezers;
  - de y-as van grafieken was te ruim geschaald;
  - tekst in smalle grafieken was te klein;
  - overlappende avatars knipten de initialen af.

## 6. Beperkingen en openstaande punten
1. **Er is nog geen login (fase 2).** Zet de app niet publiek online. Persoonlijke voorkeuren staan tot fase 3 in de browser.
2. **Huisstijl:** doorgevoerd volgens het brandbook (zie §9). Lufga is een commercieel lettertype; tot de licentiebestanden zijn geplaatst, valt de app terug op Outfit.
3. **Transfertool:** wordt gebouwd op transfer.deleomedia.nl in fase 8. Pas als hij live is, komt hij in het menu.
4. **Hosting en back-ups** moeten nog gekozen worden; zie de architectuurdocumentatie §8.

## 7. Gebruik
- **Ontwerpen bekijken:** gebruikersmenu → *Designsysteem & ontwerpen*, of ga naar `/ontwerp`.
- **Voorkeuren:** via het gebruikersmenu (rechtsboven).
- **Bedrijfsgegevens en tools:** via Instellingen.

## 8. Voortgang masterplan
Fase 1 van 20 is afgerond. Fase 2 (authenticatie, rollen en rechten) start pas na expliciete opdracht.

## 9. Huisstijl doorgevoerd (na akkoord)
- **Tokens:** alle design tokens zijn omgezet naar het brandbook.
  - Licht: Cotton als achtergrond, Prussian Blue als tekst, Raspberry als accent.
  - Donker: Prussian-tinten met tekst in Soft Linen.
- **Sidebar:** in Prussian Blue, met het officiële woordmerk. Ingeklapt toont hij het beeldmerk. Het actieve item is Berry Crush, de toegestane combinatie volgens het brandbook.
- **Logo en icoon:** het woordmerk bestaat uit de exacte vectorpaden uit het brandbook. Het beeldmerk werkt als kleurbaar masker, en de favicon en het app-icoon zijn Berry op Prussian.
- **Merkelementen:** een merkbanner op het dashboard (Raspberry met patroon en "stijlelement"-vorm) en een gemerkte 404-pagina en "gepland"-pagina.
- **Vakgebiedkleuren als labels:** social & advertising, web & performance en content & branding, zoals op de website.
- **Grafiekpalet:** gebaseerd op de merkkleuren en opnieuw gevalideerd op kleurenblindheid, in licht en donker.
- **Huisstijl-tabblad op `/ontwerp`:** logo, beeldmerk, kleuren, kleurgebruik (toegestaan en niet toegestaan), typografie en vormen.
- **Zoekfunctie:** treffers in de naam staan nu boven treffers in de omschrijving, zodat Enter altijd het verwachte resultaat opent.
- **Tests:** alle 14 end-to-end-controles drie keer achter elkaar geslaagd, plus typecheck, lint, unit-tests en build.
- **Documentatie:** `docs/HUISSTIJL.md`.

## 10. Menu vereenvoudigd (na feedback)
- **Kleiner hoofdmenu:** maximaal ~10 hoofdonderdelen in plaats van 45 items. Alle onderdelen uit §33 bestaan nog, maar als subonderdelen van hun hoofdonderdeel.
- **Standaard alleen wat werkt:** nu zijn dat Dashboard, Tools (met de QR-generator, uitklapbaar) en Instellingen. Geplande onderdelen kun je tonen via het gebruikersmenu.
- **Rustiger opmaak:** grotere items, geen sectiekoppen en geen fase-codes. Bovenaan staat een logoblok met het beeldmerk (Prussian op Peach) en het woordmerk.
- **"Gepland"-pagina's:** een hoofdonderdeel toont welke subonderdelen eronder komen. Subonderdelen hebben een kruimelpad terug naar het hoofdonderdeel.
- **Tests:** de end-to-end test is aangepast en uitgebreid (het menu toont standaard 2 items en maximaal 12 als geplande onderdelen aan staan). Typecheck, lint, unit-tests en build slagen.
- **Merkpatroon vervangen** door het officiële patroon uit het brandbook: dichte, gekantelde d's. Het wordt als masker gebruikt (`public/brand/pattern.webp`), zodat het toon-op-toon in elke merkkleur werkt. Op het dashboard staat het als Berry op Raspberry, zoals de brandbookcover.
- **Navigatiefouten opgelost:**
  - Snel typen in de zoekfunctie en direct Enter opende soms het verkeerde onderdeel.
  - Navigatie vanuit de zoekfunctie bleef soms op de oude pagina hangen.
  - De zoekresultaten zijn nu echte links, net als het menu.
  - De "gepland"-route is een route met één segment (`[module]`) in plaats van een catch-all.
- **Bekend punt (Next.js):** wie binnen ongeveer 0,1 seconde na een vorige navigatie opnieuw navigeert, ziet soms nog de oude pagina, terwijl de URL al is gewijzigd.
  - In normaal tempo is dat in 60 van de 60 pogingen niet voorgekomen.
  - De end-to-end test navigeert daarom in een realistisch tempo.
  - Bij een Next.js-update opnieuw controleren.
- **Open punt:** in ongeveer 1 op de 5 volledige testruns staat het instellingenformulier na het opslaan kort dubbel in de pagina.
  - Dit kon ik niet reproduceren in 60 geïsoleerde pogingen, ook niet met opslaan erbij.
  - Gebruikers merken het naar verwachting niet.
  - Wordt aan het begin van fase 2 verder onderzocht.

## 11. Persoonlijke kleurindeling (na feedback)
- **Kleurindeling per gebruiker:** in het gebruikersmenu kies je uit Prussian, Raspberry, Dusk, Peach of Linen. Dit verandert de sidebar, knoppen, accenten en de focusrand, en wordt onthouden. Vanaf fase 3 komt deze keuze per gebruiker in de database.
- **Dienstkleuren blijven vast:** gezamenlijke, dienstgebonden onderdelen houden altijd hun dienstkleur:
  - social & advertising: roze;
  - web, AI & performance: blauw;
  - content & branding: oranje.
- **Werkplekken** hebben een vaste dienst. Op de "gepland"-pagina van Werkplekken staat die dienst als gekleurd label.
- **Test:** de nieuwe end-to-end controle bevestigt dat bij het wisselen van indeling de sidebar verandert, maar de dienstkleur gelijk blijft. Ook bevestigt hij dat de keuze na herladen bewaard is.
