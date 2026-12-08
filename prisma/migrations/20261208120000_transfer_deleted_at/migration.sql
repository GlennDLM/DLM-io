-- Transfers uit het overzicht kunnen verwijderen (prullenbak). Alleen toevoegen.
ALTER TABLE "transfers" ADD COLUMN "deleted_at" TIMESTAMP(3);
