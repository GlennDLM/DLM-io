#!/usr/bin/env bash
# Build op Vercel. Migraties en basisgegevens ALLEEN bij productie:
# previews delen (nog) de productiedatabase en mogen het schema niet wijzigen.
set -euo pipefail
npx prisma generate
if [ "${VERCEL_ENV:-}" = "production" ] || [ "${VERCEL_GIT_COMMIT_REF:-}" = "main" ]; then
  npx prisma migrate deploy
  npx prisma db seed
else
  echo "Geen productie-deploy (${VERCEL_ENV:-onbekend}): migraties en seed overgeslagen."
fi
npx next build
