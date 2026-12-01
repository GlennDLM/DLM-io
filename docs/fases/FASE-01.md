# Fase 1 – Technisch fundament (+ designsysteem en Tools)

**Status:** gebouwd en getest – ter beoordeling. Nog niet als "afgerond" gemarkeerd in de roadmap tot de opdrachtgever akkoord geeft.

## Doel
Een solide basis waarop alle toekomstige modules aansluiten, inclusief de definitieve vormgeving.

## Gebouwde functionaliteit
- **Applicatieshell:** inklapbare sidebar (stand wordt onthouden), mobiel schuifmenu, compacte bovenbalk, omgevingslabel, overslaan-naar-inhoud-link.
- **Navigatie** volgens het masterplan, vanuit één centraal moduleregister. Nog niet gebouwde modules staan gedempt in het menu met hun fase (bijv. "F4") en openen een eerlijke "gepland in fase X"-pagina – geen nepschermen.
- **Tools-sectie** in het menu, beheerbaar in Instellingen. **qr.deleomedia.nl** is als eerste tool toegevoegd; tools openen in een nieuw tabblad.
- **Universele zoekfunctie** (Ctrl/⌘ K, pijltjes + Enter): doorzoekt nu modules en tools; klanten/projecten/taken volgen zodra die modules bestaan.
- **Licht / donker / systeemthema**, zonder witte flits bij laden.
- **Designsysteem:** tokens voor kleuren (licht en donker), typografie, en componenten: knop, tekst-/keuze-/tekstvakvelden met label/hint/fout, kaart, kerncijfertegel, statuslabel, tabel met lege toestand, lege toestand, skeleton, meldingen (toasts), bevestigingsvenster, paginakop met kruimelpad.
- **Instellingen:** bedrijfsgegevens (naam, KvK, btw-nummer, adres, standaard btw-tarief, standaard werkuren) met server-side validatie en normalisatie (postcode → "9711 AB", btw-nummer in hoofdletters).
- **Wijzigingshistorie** op de instellingenpagina, gevoed door het append-only auditlog.
- **Foutafhandeling:** foutpagina met opnieuw-proberen, globale fallback, laadstatussen, echte 404-status voor onbekende routes.
- **Nederlandse opmaak:** euro's (centen, excl. btw), datums en tijden in Europe/Amsterdam, uren.
- **Gezondheidscontrole** `GET /api/health` voor monitoring.

## Database
Migratie `fundament`: `company_settings` (één rij), `external_tools` (soft delete), `audit_logs` (append-only via trigger).

## Pagina's
`/` Dashboard (roadmapstatus + beschikbare onderdelen; geen fictieve cijfers) · `/instellingen` · `/<module>` geplande modules · `/niet-gevonden` · `/api/health`.

## Tests en resultaten
- `npm test` – 7 unit-tests (opmaak, tijdzone incl. zomer-/wintertijd, validatie KvK/btw/postcode/https): **geslaagd**.
- `npm run typecheck`, `npm run lint`, `npm run build`: **geslaagd**.
- `tests/e2e/smoke.mjs` (Playwright, productiebuild) – **alle 10 controles geslaagd**: dashboard + tool in menu · geplande module · zoekfunctie · validatie per veld · invoer blijft behouden na fout · opslaan persistent + genormaliseerd + gelogd · tool toevoegen (https afgedwongen) en direct in menu · tool verwijderen met bevestiging · donker thema en ingeklapte sidebar onthouden · mobiel zonder horizontale scroll + menu · 404-status.
- Handmatig: auditlog weigert `UPDATE`/`DELETE` op databaseniveau.
- Tijdens het testen gevonden en opgelost: React 19 wiste formuliervelden na een validatiefout → opgelost met `useFormAction`.

## Beperkingen en openstaande punten
1. **Nog geen login (fase 2).** Niet publiek online zetten. Het auditlog vermeldt tot dan "Systeem (ontwikkelomgeving)".
2. **Huisstijl:** logo en officiële kleuren van De Leo Media ontbreken; nu een rustige neutrale basis met donkerblauw accent. Aanpassen = alleen tokens in `globals.css` en het logo in de sidebar.
3. **Transfertool:** URL nog onbekend – toe te voegen via Instellingen → Tools.
4. **Hosting en back-ups** nog te kiezen; strategie staat in `docs/ARCHITECTUUR.md` §8.
5. Beslispunt: Rianne als *Medewerker + aanvullende rol Teamlead* (voorstel) of als basisrol Teamlead.

## Gebruik
Zie `README.md` voor installatie. Instellingen → Bedrijfsgegevens invullen; Instellingen → Tools voor QR-generator, transfertool en andere hulpmiddelen.
