-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'ACTIVE', 'NOTICE_GIVEN', 'ENDED');

-- CreateEnum
CREATE TYPE "OnboardingItemKind" AS ENUM ('INFO', 'UPLOAD', 'ACCESS', 'QUESTION');

-- CreateEnum
CREATE TYPE "OnboardingItemStatus" AS ENUM ('OPEN', 'REQUESTED', 'DELIVERED', 'APPROVED', 'REJECTED', 'NOT_NEEDED');

-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "company_settings" ADD COLUMN     "contract_reminder_days" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "onboarding_intro" TEXT;

-- AlterTable
ALTER TABLE "invoice_requests" ADD COLUMN     "contract_id" TEXT;

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "onboarding_template_id" TEXT;

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "quote_id" TEXT,
    "status" "ContractStatus" NOT NULL DEFAULT 'DRAFT',
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "notice_months" INTEGER NOT NULL DEFAULT 1,
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "renewal_months" INTEGER,
    "owner_id" TEXT,
    "included_hours_monthly" DECIMAL(7,2),
    "included_work" TEXT,
    "extra_rate_cents" INTEGER,
    "billing_day" INTEGER NOT NULL DEFAULT 1,
    "auto_invoice" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "notice_given_at" DATE,
    "notice_effective_at" DATE,
    "notice_by" TEXT,
    "notice_reason" TEXT,
    "ended_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_lines" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "service_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'stuk',
    "unit_price_cents" INTEGER NOT NULL,
    "discount_percent" INTEGER,
    "vat_rate" INTEGER NOT NULL DEFAULT 21,
    "interval" "BillingInterval" NOT NULL DEFAULT 'MONTHLY',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "contract_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_deliverables" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "period" "BillingInterval" NOT NULL DEFAULT 'MONTHLY',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "contract_deliverables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_recurring_tasks" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assignee_id" TEXT,
    "interval" "BillingInterval" NOT NULL DEFAULT 'MONTHLY',
    "day_of_month" INTEGER NOT NULL DEFAULT 1,
    "estimate_mins" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "contract_recurring_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_runs" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "ref_key" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "result_id" TEXT,
    "summary" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_events" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_files" (
    "id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" BIGINT NOT NULL,
    "content_type" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3),
    "uploaded_by_id" TEXT,
    "uploaded_by_label" TEXT NOT NULL,
    "contract_id" TEXT,
    "onboarding_item_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_request_lines" (
    "id" TEXT NOT NULL,
    "invoice_request_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "unit_price_cents" INTEGER NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "vat_rate" INTEGER NOT NULL DEFAULT 21,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "invoice_request_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_template_items" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "kind" "OnboardingItemKind" NOT NULL DEFAULT 'INFO',
    "instructions" TEXT,
    "link" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "blocks_project" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "onboarding_template_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboardings" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "contract_id" TEXT,
    "project_id" TEXT,
    "quote_id" TEXT,
    "status" "OnboardingStatus" NOT NULL DEFAULT 'OPEN',
    "token" TEXT NOT NULL,
    "intro" TEXT,
    "due_date" DATE,
    "owner_id" TEXT,
    "created_by_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "onboardings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_items" (
    "id" TEXT NOT NULL,
    "onboarding_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "kind" "OnboardingItemKind" NOT NULL DEFAULT 'INFO',
    "instructions" TEXT,
    "link" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "blocks_project" BOOLEAN NOT NULL DEFAULT false,
    "status" "OnboardingItemStatus" NOT NULL DEFAULT 'REQUESTED',
    "answer" TEXT,
    "review_note" TEXT,
    "delivered_at" TIMESTAMP(3),
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "onboarding_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_events" (
    "id" TEXT NOT NULL,
    "onboarding_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "onboarding_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contracts_number_key" ON "contracts"("number");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_quote_id_key" ON "contracts"("quote_id");

-- CreateIndex
CREATE INDEX "contracts_client_id_idx" ON "contracts"("client_id");

-- CreateIndex
CREATE INDEX "contracts_status_deleted_at_idx" ON "contracts"("status", "deleted_at");

-- CreateIndex
CREATE INDEX "contract_lines_contract_id_idx" ON "contract_lines"("contract_id");

-- CreateIndex
CREATE INDEX "contract_deliverables_contract_id_idx" ON "contract_deliverables"("contract_id");

-- CreateIndex
CREATE INDEX "contract_recurring_tasks_contract_id_idx" ON "contract_recurring_tasks"("contract_id");

-- CreateIndex
CREATE INDEX "contract_runs_contract_id_created_at_idx" ON "contract_runs"("contract_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "contract_runs_contract_id_kind_ref_key_period_key" ON "contract_runs"("contract_id", "kind", "ref_key", "period");

-- CreateIndex
CREATE INDEX "contract_events_contract_id_occurred_at_idx" ON "contract_events"("contract_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_storage_key_key" ON "stored_files"("storage_key");

-- CreateIndex
CREATE INDEX "stored_files_contract_id_idx" ON "stored_files"("contract_id");

-- CreateIndex
CREATE INDEX "stored_files_onboarding_item_id_idx" ON "stored_files"("onboarding_item_id");

-- CreateIndex
CREATE INDEX "invoice_request_lines_invoice_request_id_idx" ON "invoice_request_lines"("invoice_request_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_templates_name_key" ON "onboarding_templates"("name");

-- CreateIndex
CREATE INDEX "onboarding_template_items_template_id_idx" ON "onboarding_template_items"("template_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboardings_quote_id_key" ON "onboardings"("quote_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboardings_token_key" ON "onboardings"("token");

-- CreateIndex
CREATE INDEX "onboardings_client_id_idx" ON "onboardings"("client_id");

-- CreateIndex
CREATE INDEX "onboardings_project_id_idx" ON "onboardings"("project_id");

-- CreateIndex
CREATE INDEX "onboardings_status_deleted_at_idx" ON "onboardings"("status", "deleted_at");

-- CreateIndex
CREATE INDEX "onboarding_items_onboarding_id_idx" ON "onboarding_items"("onboarding_id");

-- CreateIndex
CREATE INDEX "onboarding_events_onboarding_id_occurred_at_idx" ON "onboarding_events"("onboarding_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "invoice_requests" ADD CONSTRAINT "invoice_requests_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_onboarding_template_id_fkey" FOREIGN KEY ("onboarding_template_id") REFERENCES "onboarding_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_lines" ADD CONSTRAINT "contract_lines_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_lines" ADD CONSTRAINT "contract_lines_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_deliverables" ADD CONSTRAINT "contract_deliverables_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_recurring_tasks" ADD CONSTRAINT "contract_recurring_tasks_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_recurring_tasks" ADD CONSTRAINT "contract_recurring_tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_runs" ADD CONSTRAINT "contract_runs_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_events" ADD CONSTRAINT "contract_events_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_onboarding_item_id_fkey" FOREIGN KEY ("onboarding_item_id") REFERENCES "onboarding_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_request_lines" ADD CONSTRAINT "invoice_request_lines_invoice_request_id_fkey" FOREIGN KEY ("invoice_request_id") REFERENCES "invoice_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_template_items" ADD CONSTRAINT "onboarding_template_items_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "onboarding_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboardings" ADD CONSTRAINT "onboardings_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_items" ADD CONSTRAINT "onboarding_items_onboarding_id_fkey" FOREIGN KEY ("onboarding_id") REFERENCES "onboardings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_events" ADD CONSTRAINT "onboarding_events_onboarding_id_fkey" FOREIGN KEY ("onboarding_id") REFERENCES "onboardings"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Rechten (alleen toevoegingen): nieuw onderdeel Klantonboarding; contracten voor Admin (bestond al sinds fase 2, voor de zekerheid).
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('onboarding.bekijken'), ('onboarding.aanmaken'), ('onboarding.bewerken'), ('onboarding.verwijderen'),
  ('contracten.bekijken'), ('contracten.aanmaken'), ('contracten.bewerken'), ('contracten.verwijderen'), ('contracten.herstellen'), ('contracten.exporteren'), ('contracten.goedkeuren')) AS p(perm)
WHERE r."key" = 'admin'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'toegewezen' FROM "roles" r
CROSS JOIN (VALUES ('onboarding.bekijken'), ('onboarding.bewerken')) AS p(perm)
WHERE r."key" = 'medewerker'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'onboarding.bekijken', 'toegewezen' FROM "roles" r WHERE r."key" = 'projectleider'
ON CONFLICT DO NOTHING;
