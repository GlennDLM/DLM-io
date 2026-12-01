# Architectuur – De Leo Media Workspace

Vastgelegd in fase 1. Wijzigingen in deze afspraken worden in de changelog vermeld.

## 1. Technologiekeuze

| Onderdeel | Keuze | Waarom |
|---|---|---|
| Applicatie | **Next.js 15 (App Router) + React 19 + TypeScript (strict)** | Eén codebase voor interface en server; server components en server actions houden bedrijfslogica en rechtencontrole aan de serverkant. |
| Database | **PostgreSQL 16** | Relationeel, betrouwbaar, sterk in relaties, JSON, full-text search en triggers. |
| Datalaag | **Prisma 6** met versiebeheerde migraties | Typeveilige queries; iedere schemawijziging is een gecontroleerde migratie. |
| Validatie | **Zod** | Dezelfde schema's valideren invoer op de server (en kunnen client-side hergebruikt worden). |
| Vormgeving | **Tailwind CSS 4** met eigen design tokens, **lucide**-iconen, lettertype Geist | Consistent, licht, geen generieke UI-kit-uitstraling. |
| Tests | Node test runner (unit) + Playwright (end-to-end rooktest) | |

**Hosting (gekozen 1 december 2026):** Vercel (app, regio Frankfurt, automatische deploys vanuit GitHub) en Neon (PostgreSQL, regio Frankfurt, met point-in-time herstel). Stappenplan: README. Bij fase 20 wordt opnieuw beoordeeld of een eigen EU-server (bijv. Hetzner + Coolify) gewenst is.

Oorspronkelijke notitie: De applicatie draait op iedere Node 20+-omgeving met PostgreSQL (bijv. een EU-VPS met Docker, of een beheerde Postgres in de EU). Advies: EU-hosting i.v.m. AVG.

## 2. Mappenstructuur

```
prisma/                 schema, migraties, seed (basisgegevens, geen testdata)
src/app/(app)/          alles binnen de applicatieshell (sidebar + bovenbalk)
  (modules)/            gebouwde modules – één map per module
  ontwerp/              designsysteem en visuele ontwerpen (alleen ontwikkel/test, fictieve gegevens)
  [...slug]/            nette "gepland in fase X"-pagina voor nog niet gebouwde modules
src/app/api/            API-routes (nu: /api/health)
src/components/ui/      herbruikbare componenten (knop, velden, kaart, tabel, badge, melding, dialoog…)
src/components/layout/  applicatieshell, sidebar, zoekfunctie, themawissel
src/lib/                kern: env, db, opmaak (NL/EUR/tijdzone), navigatieregister, iconen, audit
src/server/             server-only gegevensfuncties die door meerdere modules worden gebruikt
src/middleware.ts       routepoort (fase 1: echte 404's; fase 2: sessiecontrole)
tests/                  unit-tests en e2e-rooktest
docs/                   masterplan, architectuur, fase-rapporten
```

**Nieuwe module toevoegen:** (1) zet de status in `src/lib/navigation.ts` op `beschikbaar`, (2) maak `src/app/(app)/(modules)/<module>/page.tsx`, (3) server actions in `actions.ts` naast de pagina, Zod-schema in `schema.ts`, (4) migratie voor nieuwe tabellen. De hoofdstructuur hoeft niet te veranderen.

## 3. Conventies in code

- **Designsysteem:** nieuwe schermen gebruiken uitsluitend componenten uit `src/components/ui/` (knop, velden, dropdown, modal, zijpaneel, tabbladen, tooltip, filters, zoekveld, schakelaar, avatar, voortgang, widget, grafieken, tabel, statuslabel, lege toestand, skeleton, meldingen, bevestiging). Overzicht en voorbeelden: `/ontwerp`.
- **Grafieken:** maximaal 3 reeksen in vaste kleurvolgorde (`--series-1..3`, CVD-gevalideerd voor licht en donker), één y-as, legenda bij ≥ 2 reeksen, tooltip en tabelweergave altijd aanwezig, ontbrekende waarden nooit als 0.

- Alle tekst in de interface Nederlands; code (variabelen, modellen) Engels.
- Iedere mutatie is een **server action** die een `ActionResult` teruggeeft (`ok`, `message`, `fieldErrors`). Formulieren gebruiken `useFormAction`, dat automatisch meldingen toont en invoer behoudt bij fouten.
- Opmaak altijd via `src/lib/format.ts` (`formatCents`, `formatDate`, `formatDateTime`, `formatMinutes` …), nooit losse `toLocaleString`-aanroepen.
- Kleuren alleen via tokens (`bg-surface`, `text-muted`, `bg-accent` …), nooit hardgecodeerde hex-waarden in componenten.
- Statuslabels altijd tekst + kleur.

## 4. Databaseconventies

- Modellen Engels/PascalCase, tabellen en kolommen `snake_case` (via `@@map`/`@map`).
- Primaire sleutels: `cuid` (niet raadbaar, geen oplopende nummers naar buiten). Leesbare nummers (offerte 2027-0012) worden aparte velden.
- Iedere tabel: `created_at`, `updated_at`. Tijden worden in UTC opgeslagen en in Europe/Amsterdam getoond.
- **Bedragen als integer in eurocenten, exclusief btw.** Btw-tarief apart opgeslagen. Nooit floats voor geld.
- **Soft delete** (`deleted_at`) voor alles wat in de prullenbak hersteld moet kunnen worden. Definitief verwijderen is een aparte, beschermde handeling (super admin, extra bevestiging, bewaartermijn).
- Eén centrale tabel per kernobject (klant, medewerker, project, taak, dienst, bestand). Vakgebieden krijgen extra tabellen die naar het kernobject verwijzen – nooit een eigen klantenlijst.
- Iedere schemawijziging via `prisma migrate`; migraties worden nooit achteraf aangepast en verwijderen geen data zonder expliciete toestemming.

## 5. Auditlog

`audit_logs` is **append-only**: een PostgreSQL-trigger weigert iedere `UPDATE` en `DELETE`, ook bij directe databasetoegang via de applicatiegebruiker. Iedere belangrijke wijziging schrijft in dezelfde transactie een regel met actie, object, samenvatting en gewijzigde velden (van → naar). Vanaf fase 2 wordt de ingelogde gebruiker en het IP-adres vastgelegd.

## 6. Beveiligingsarchitectuur

| Laag | Maatregel | Fase |
|---|---|---|
| Transport | Alleen HTTPS in productie, HSTS | 20 (config), hosting |
| Authenticatie | Uitnodiging (geen openbare registratie), Argon2id-wachtwoorden, 2FA (TOTP, versleuteld, herstelcodes), sessies in database met gehashte tokens, vergrendeling na 5 pogingen | 2 ✓ |
| Autorisatie | Rechten per onderdeel × handeling × bereik (`src/lib/permissions.ts`); gecontroleerd in iedere pagina (`requirePagePermission`) en serveractie (`requireActionPermission`). Middleware is alleen een eerste filter. | 2 ✓ |
| Invoer | Zod-validatie op de server voor iedere mutatie; externe links alleen `https://` | 1 ✓ |
| Logging | Append-only auditlog | 1 ✓ |
| Geheimen | Alleen in omgevingsvariabelen/secret store, nooit in de database als platte tekst of in git; `.env` staat in `.gitignore` | 1 ✓ |
| Externe accountgegevens | Niet in het CRM; koppeling met wachtwoordmanager | 18 |
| Indexering | `noindex, nofollow` op de hele applicatie | 1 ✓ |

> Sinds fase 2 is er een volledige login met rollen en rechten. De tijdelijke HTTP Basic-poort kan weg zodra de eerste super admin is aangemaakt.

## 7. Omgevingen

| Omgeving | `APP_ENV` | Database | Opmerking |
|---|---|---|---|
| Ontwikkeling | `development` | lokaal | Label "Ontwikkelomgeving" in de bovenbalk |
| Test / acceptatie | `test` | aparte database, eventueel herkenbare demodata | Label "Testomgeving" |
| Productie | `production` | aparte database, nooit testdata | Geen label |

Omgevingsvariabelen worden bij opstarten gevalideerd (`src/lib/env.ts`); ontbreekt er iets, dan start de app niet.

## 8. Back-upstrategie (in te richten bij hosting)

- Dagelijkse volledige back-up (`pg_dump`, versleuteld) + continue WAL-archivering voor point-in-time recovery, opgeslagen bij een **andere** EU-provider dan de applicatie.
- Bewaren: 14 dagelijkse, 8 wekelijkse, 12 maandelijkse.
- **Maandelijkse hersteltest** naar een losse database, vastgelegd in het logboek. Een back-up die niet getest is, telt niet.
- Bestanden (fase 13) krijgen versiebeheer en een eigen back-upschema bij de opslagprovider.

## 9. AVG

Dataminimalisatie (alleen gegevens die nodig zijn), bewaartermijnen per gegevenssoort, verwijderprocedure via prullenbak → definitief verwijderen na termijn, geen medische gegevens in het systeem, verwerkersovereenkomsten met hosting- en koppelingspartijen, inzage/export per persoon mogelijk (fase 16/20).
