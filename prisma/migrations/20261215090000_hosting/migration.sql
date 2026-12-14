-- CreateEnum
CREATE TYPE "HostingKind" AS ENUM ('HOSTING', 'DOMAIN', 'EMAIL', 'LICENSE', 'OTHER');

-- CreateEnum
CREATE TYPE "HostingStatus" AS ENUM ('PENDING', 'ACTIVE', 'CANCELLED', 'ENDED');

-- AlterTable
ALTER TABLE "invoice_requests" ADD COLUMN     "hosting_asset_id" TEXT;

-- CreateTable
CREATE TABLE "hosting_assets" (
    "id" TEXT NOT NULL,
    "kind" "HostingKind" NOT NULL,
    "name" TEXT NOT NULL,
    "status" "HostingStatus" NOT NULL DEFAULT 'ACTIVE',
    "client_id" TEXT,
    "website_id" TEXT,
    "parent_id" TEXT,
    "provider" TEXT,
    "plan" TEXT,
    "start_date" DATE,
    "renewal_date" DATE,
    "interval" "BillingInterval" NOT NULL DEFAULT 'YEARLY',
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "auto_invoice" BOOLEAN NOT NULL DEFAULT false,
    "reminder_days" INTEGER NOT NULL DEFAULT 30,
    "cost_cents" INTEGER,
    "price_cents" INTEGER,
    "assignee_id" TEXT,
    "notes" TEXT,
    "reminder_task_for" DATE,
    "check_enabled" BOOLEAN NOT NULL DEFAULT false,
    "checked_at" TIMESTAMP(3),
    "reachable" BOOLEAN,
    "http_status" INTEGER,
    "response_ms" INTEGER,
    "ssl_valid_to" TIMESTAMP(3),
    "ssl_issuer" TEXT,
    "check_error" TEXT,
    "alert_state" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "hosting_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hosting_events" (
    "id" TEXT NOT NULL,
    "asset_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hosting_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hosting_assets_client_id_idx" ON "hosting_assets"("client_id");

-- CreateIndex
CREATE INDEX "hosting_assets_kind_status_idx" ON "hosting_assets"("kind", "status");

-- CreateIndex
CREATE INDEX "hosting_assets_renewal_date_idx" ON "hosting_assets"("renewal_date");

-- CreateIndex
CREATE INDEX "hosting_events_asset_id_created_at_idx" ON "hosting_events"("asset_id", "created_at");

-- AddForeignKey
ALTER TABLE "invoice_requests" ADD CONSTRAINT "invoice_requests_hosting_asset_id_fkey" FOREIGN KEY ("hosting_asset_id") REFERENCES "hosting_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hosting_assets" ADD CONSTRAINT "hosting_assets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hosting_assets" ADD CONSTRAINT "hosting_assets_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hosting_assets" ADD CONSTRAINT "hosting_assets_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "hosting_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hosting_assets" ADD CONSTRAINT "hosting_assets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hosting_events" ADD CONSTRAINT "hosting_events_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "hosting_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Rechten werkplek Hosting & domeinen voor bestaande rollen (alleen toevoegen)
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('hosting.bekijken'), ('hosting.aanmaken'), ('hosting.bewerken'), ('hosting.verwijderen'), ('hosting.herstellen')) AS p(perm)
WHERE r."key" = 'admin'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'team' FROM "roles" r
CROSS JOIN (VALUES ('hosting.bekijken'), ('hosting.aanmaken'), ('hosting.bewerken')) AS p(perm)
WHERE r."key" = 'teamlead'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'hosting.bekijken', 'toegewezen' FROM "roles" r WHERE r."key" = 'projectleider'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'vakgebied' FROM "roles" r
CROSS JOIN (VALUES ('hosting.bekijken'), ('hosting.aanmaken'), ('hosting.bewerken')) AS p(perm)
WHERE r."key" = 'medewerker'
ON CONFLICT DO NOTHING;
