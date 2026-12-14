# De Leo Media Workspace

Centrale CRM- en bedrijfsomgeving van De Leo Media. Gefaseerd gebouwd volgens [`docs/MASTERPLAN.md`](docs/MASTERPLAN.md). Technische afspraken: [`docs/ARCHITECTUUR.md`](docs/ARCHITECTUUR.md). Voortgang: [`CHANGELOG.md`](CHANGELOG.md) en `docs/fases/`.

**Huidige stand:** fase 12B van 20 (hosting en domeinbeheer) – zie `docs/fases/FASE-12B.md`. Een overzicht van alle fases staat in `docs/FASES-OVERZICHT.md`. Eerder: fase 12A (werkplek Webdesign), 11 (rapportagebouwer), 10 (contracten en klantonboarding), 9 (diensten, sales en offertes), 8 (tools en transfertool), 7 (planning en uren), 6 (projecten), 5 (taken en meldingen), 4 (CRM), 3 (medewerkers), 2 (authenticatie) en 1 (fundament, masterplan v2). Componenten en ontwerpen: `/ontwerp` (alleen ontwikkel/test).

## Vereisten
Node.js 20+ en PostgreSQL 16.

## Installatie (ontwikkeling)

```bash
npm install
```

```bash
cp .env.example .env
```

Vul in `.env` de `DATABASE_URL` in, daarna:

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script | Doel |
|---|---|
| `npm run dev` | Ontwikkelserver |
| `npm run build` / `npm start` | Productiebuild en -server |
| `npm run typecheck` / `npm run lint` | Controles |
| `npm test` | Unit-tests |
| `npm run db:migrate` | Nieuwe migratie maken/toepassen (ontwikkeling) |
| `npm run db:deploy` | Migraties toepassen (test/productie) |
| `npm run db:seed` | Basisgegevens (veilig herhaalbaar) |
| `BASE_URL=http://localhost:3000 node tests/e2e/smoke.mjs` | End-to-end rooktest (vereist Playwright) |
| `tests/e2e/auth.mjs` → `team.mjs` → `klanten.mjs` → `taken.mjs` → `projecten.mjs` → `uren.mjs` → `tools.mjs` → `sales.mjs` | End-to-end tests fase 2–9, in deze volgorde op een lege database (zie kop van ieder bestand) |

> Tot en met fase 1 is er geen login. Zet de applicatie niet publiek online vóór fase 2.

## Online zetten (automatisch bij elke push)

De applicatie staat op **Vercel** (app, regio Frankfurt) met een **Neon**-database (PostgreSQL, regio Frankfurt).

- Push naar `main` → automatisch live (productie-URL / eigen domein).
- Push naar een andere branch → **geen** deploy voor `fase-*`-branches (`git.deploymentEnabled` in `vercel.json`). Previews zouden anders de productiedatabase delen en daar migraties op draaien. Previews komen terug zodra er een aparte testdatabase is (bijv. een Neon-branch per preview).
- Bij een productie-deploy draait `scripts/vercel-build.sh`: databasemigraties (`prisma migrate deploy`), basisgegevens (`prisma db seed`, veilig herhaalbaar) en de build. Bij een niet-productie-build worden migraties en seed altijd overgeslagen (dubbele beveiliging).

### Eenmalig instellen

1. **Neon:** project in regio *AWS Europe Central 1 (Frankfurt)*, alleen "Postgres database" aan. Kopieer bij *Connect* twee verbindingen: de **pooled** (host bevat `-pooler`) en de **directe**.
2. **Vercel:** *Add New → Project* → importeer `GlennDLM/DLM-io`. Framework wordt automatisch herkend (Next.js).
3. **Environment Variables** (Vercel → Project → Settings → Environment Variables, voor *Production* en *Preview*):

| Naam | Waarde |
|---|---|
| `DATABASE_URL` | Neon **pooled** verbinding |
| `DIRECT_URL` | Neon **directe** verbinding |
| `APP_ENV` | `test` (tot de echte livegang) |
| `APP_URL` | de online URL, bijv. `https://workspace.deleomedia.nl` |
| `BASIC_AUTH_USER` | gebruikersnaam voor de wachtwoordpoort |
| `BASIC_AUTH_PASSWORD` | sterk wachtwoord (min. 16 tekens) – tijdelijk, tot de eerste super admin bestaat |
| `AUTH_SECRET` | willekeurige reeks van min. 32 tekens (nooit meer wijzigen) |
| `SETUP_TOKEN` | eenmalige code voor `/setup` (min. 16 tekens) |
| `RESEND_API_KEY` / `MAIL_FROM` | optioneel: e-mail voor uitnodigingen en herstellinks |

4. **Deploy** (of push een commit). Daarna: *Settings → Domains* → `workspace.deleomedia.nl` toevoegen en het getoonde CNAME-record bij de domeinbeheerder instellen.

> **Wachtwoordpoort:** tot fase 2 (accounts en rechten) vraagt de online omgeving om de gebruikersnaam en het wachtwoord hierboven. Zonder die twee variabelen staat de poort uit — zet ze online dus altijd. Preview-omgevingen gebruiken dezelfde database; schrijf daar geen echte klantgegevens weg zolang `APP_ENV=test` is.

## Tests

```bash
npm test
```

End-to-end (lege testdatabase, server op poort 3200):

```bash
BASE_URL=http://localhost:3200 STATE=/tmp/state.json node tests/e2e/auth.mjs
```

```bash
BASE_URL=http://localhost:3200 STATE=/tmp/state.json PHOTO=/pad/naar/foto.png node tests/e2e/team.mjs
```

```bash
BASE_URL=http://localhost:3200 STATE=/tmp/state.json node tests/e2e/smoke.mjs
```
