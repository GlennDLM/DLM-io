# Fase 1 – Technisch fundament en definitief designsysteem

**Masterplan:** versie 2 (20 fases), §36 fase 1.
**Status:** gebouwd en getest. In de roadmap staat de fase pas op "afgerond" als de opdrachtgever akkoord geeft.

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
2. **Huisstijl:** het logo en de officiële kleuren ontbreken. deleomedia.nl is vanuit de ontwikkelomgeving niet bereikbaar, dus aanleveren is nodig. Aanpassen gebeurt op één plek: de tokens in `globals.css` en het logo in de sidebar.
3. **Transfertool:** de URL is onbekend. Toevoegen kan via Instellingen → Tools. Volledig toolbeheer (categorieën, rollen, favorieten, tonen binnen het systeem) volgt in fase 8.
4. **Hosting en back-ups** moeten nog gekozen worden; zie de architectuurdocumentatie §8.

## 7. Gebruik
- **Ontwerpen bekijken:** gebruikersmenu → *Designsysteem & ontwerpen*, of ga naar `/ontwerp`.
- **Voorkeuren:** via het gebruikersmenu (rechtsboven).
- **Bedrijfsgegevens en tools:** via Instellingen.

## 8. Voortgang masterplan
Fase 1 van 20 is gebouwd en wacht op akkoord. Fase 2 (authenticatie, rollen en rechten) start pas na expliciete opdracht.
