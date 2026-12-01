# De Leo Media Workspace

Centrale CRM- en bedrijfsomgeving van De Leo Media. Gefaseerd gebouwd volgens [`docs/MASTERPLAN.md`](docs/MASTERPLAN.md). Technische afspraken: [`docs/ARCHITECTUUR.md`](docs/ARCHITECTUUR.md). Voortgang: [`CHANGELOG.md`](CHANGELOG.md) en `docs/fases/`.

**Huidige stand:** fase 1 van 20 – technisch fundament en definitief designsysteem (masterplan v2). Componenten en ontwerpen: `/ontwerp` (alleen ontwikkel/test).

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

> Tot en met fase 1 is er geen login. Zet de applicatie niet publiek online vóór fase 2.
