-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('ONCE', 'MONTHLY', 'QUARTERLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "SalesStageKind" AS ENUM ('OPEN', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "LeadKind" AS ENUM ('LEAD', 'OPPORTUNITY');

-- CreateEnum
CREATE TYPE "LeadActivityType" AS ENUM ('NOTE', 'CALL', 'EMAIL', 'MEETING', 'SYSTEM');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- AlterTable
ALTER TABLE "company_settings" ADD COLUMN     "iban" TEXT,
ADD COLUMN     "payment_term_days" INTEGER NOT NULL DEFAULT 14,
ADD COLUMN     "quote_follow_up_days" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "quote_intro" TEXT,
ADD COLUMN     "quote_terms" TEXT,
ADD COLUMN     "quote_validity_days" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "services" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'stuk',
    "price_cents" INTEGER NOT NULL,
    "cost_cents" INTEGER,
    "vat_rate" INTEGER NOT NULL DEFAULT 21,
    "estimated_minutes" INTEGER,
    "interval" "BillingInterval" NOT NULL DEFAULT 'ONCE',
    "tiers" JSONB,
    "discipline_id" TEXT,
    "project_template_id" TEXT,
    "terms" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_stages" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "SalesStageKind" NOT NULL DEFAULT 'OPEN',
    "probability" INTEGER NOT NULL DEFAULT 10,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "kind" "LeadKind" NOT NULL DEFAULT 'LEAD',
    "title" TEXT NOT NULL,
    "company_name" TEXT,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "city" TEXT,
    "kvk_number" TEXT,
    "source" TEXT,
    "opportunity_type" TEXT,
    "service_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "owner_id" TEXT,
    "stage_id" TEXT NOT NULL,
    "value_cents" INTEGER,
    "probability" INTEGER,
    "follow_up_at" DATE,
    "lost_reason" TEXT,
    "client_id" TEXT,
    "closed_at" TIMESTAMP(3),
    "converted_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_activities" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "type" "LeadActivityType" NOT NULL DEFAULT 'NOTE',
    "body" TEXT NOT NULL,
    "author_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "lead_id" TEXT,
    "client_id" TEXT,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "status" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "intro" TEXT,
    "terms" TEXT,
    "payment_term_days" INTEGER NOT NULL DEFAULT 14,
    "valid_until" DATE NOT NULL,
    "owner_id" TEXT,
    "token" TEXT NOT NULL,
    "review_note" TEXT,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "accepted_at" TIMESTAMP(3),
    "accepted_name" TEXT,
    "accepted_role" TEXT,
    "accepted_ip_hash" TEXT,
    "accepted_version_id" TEXT,
    "rejected_at" TIMESTAMP(3),
    "reject_reason" TEXT,
    "follow_up_at" DATE,
    "reminded_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_lines" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "service_id" TEXT,
    "description" TEXT NOT NULL,
    "details" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'stuk',
    "unit_price_cents" INTEGER NOT NULL,
    "tiers" JSONB,
    "discount_percent" INTEGER,
    "vat_rate" INTEGER NOT NULL DEFAULT 21,
    "interval" "BillingInterval" NOT NULL DEFAULT 'ONCE',
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "selected" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "quote_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_versions" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_events" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "services_deleted_at_is_active_idx" ON "services"("deleted_at", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "sales_stages_name_key" ON "sales_stages"("name");

-- CreateIndex
CREATE UNIQUE INDEX "leads_number_key" ON "leads"("number");

-- CreateIndex
CREATE INDEX "leads_deleted_at_stage_id_idx" ON "leads"("deleted_at", "stage_id");

-- CreateIndex
CREATE INDEX "leads_owner_id_idx" ON "leads"("owner_id");

-- CreateIndex
CREATE INDEX "leads_client_id_idx" ON "leads"("client_id");

-- CreateIndex
CREATE INDEX "lead_activities_lead_id_at_idx" ON "lead_activities"("lead_id", "at");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_number_key" ON "quotes"("number");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_token_key" ON "quotes"("token");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_accepted_version_id_key" ON "quotes"("accepted_version_id");

-- CreateIndex
CREATE INDEX "quotes_deleted_at_status_idx" ON "quotes"("deleted_at", "status");

-- CreateIndex
CREATE INDEX "quotes_client_id_idx" ON "quotes"("client_id");

-- CreateIndex
CREATE INDEX "quotes_lead_id_idx" ON "quotes"("lead_id");

-- CreateIndex
CREATE INDEX "quote_lines_quote_id_idx" ON "quote_lines"("quote_id");

-- CreateIndex
CREATE INDEX "quote_versions_quote_id_version_idx" ON "quote_versions"("quote_id", "version");

-- CreateIndex
CREATE INDEX "quote_events_quote_id_at_idx" ON "quote_events"("quote_id", "at");

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_project_template_id_fkey" FOREIGN KEY ("project_template_id") REFERENCES "project_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "sales_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_accepted_version_id_fkey" FOREIGN KEY ("accepted_version_id") REFERENCES "quote_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rechten aan bestaande rollen toevoegen (alleen toevoegen):
-- admin: diensten volledig; medewerker: eigen leads/kansen signaleren en diensten bekijken;
-- financieel beheerder: offertes en diensten inzien.
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('diensten.bekijken'), ('diensten.aanmaken'), ('diensten.bewerken'), ('diensten.verwijderen')) AS p(perm)
WHERE r."key" = 'admin'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'eigen' FROM "roles" r
CROSS JOIN (VALUES ('sales.bekijken'), ('sales.aanmaken'), ('sales.bewerken')) AS p(perm)
WHERE r."key" = 'medewerker'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'diensten.bekijken', 'alles' FROM "roles" r WHERE r."key" IN ('medewerker', 'financieel_beheerder')
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('offertes.bekijken'), ('offertes.exporteren')) AS p(perm)
WHERE r."key" = 'financieel_beheerder'
ON CONFLICT DO NOTHING;
