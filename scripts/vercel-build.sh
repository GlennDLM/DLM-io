#!/usr/bin/env bash
# Build op Vercel. Migraties en basisgegevens ALLEEN bij productie:
# previews delen (nog) de productiedatabase en mogen het schema niet wijzigen.
set -euo pipefail
npx prisma generate
# Overslaan alleen als Vercel expliciet aangeeft dat dit geen productie is.
REF="${VERCEL_GIT_COMMIT_REF:-}"
if [ "${VERCEL_ENV:-}" = "preview" ] || { [ -n "$REF" ] && [ "$REF" != "main" ]; }; then
  echo "Geen productie-deploy: migraties en seed overgeslagen."
else
  npx prisma migrate deploy
  npx prisma db seed
fi
npx next build
