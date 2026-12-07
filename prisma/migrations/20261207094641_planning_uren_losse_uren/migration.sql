-- CreateEnum
CREATE TYPE "CalendarEventType" AS ENUM ('APPOINTMENT', 'SHOOT', 'MEETING', 'COMPANY', 'LEAVE', 'ABSENCE', 'OTHER');

-- CreateEnum
CREATE TYPE "TimeEntryKind" AS ENUM ('CONTRACT', 'LOOSE', 'INTERNAL');

-- CreateEnum
CREATE TYPE "TimeEntryStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "LooseHoursStatus" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'INFO_NEEDED', 'APPROVED', 'READY_TO_INVOICE', 'INVOICED', 'PAID', 'IN_CONTRACT', 'NON_BILLABLE', 'REJECTED');

-- CreateEnum
CREATE TYPE "InvoiceRequestStatus" AS ENUM ('OPEN', 'INVOICED', 'PAID', 'CANCELLED');

-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "rate_id" TEXT;

-- CreateTable
CREATE TABLE "calendar_events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "CalendarEventType" NOT NULL DEFAULT 'APPOINTMENT',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "all_day" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "description" TEXT,
    "company_wide" BOOLEAN NOT NULL DEFAULT false,
    "owner_id" TEXT NOT NULL,
    "client_id" TEXT,
    "project_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_attendees" (
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "calendar_attendees_pkey" PRIMARY KEY ("event_id","user_id")
);

-- CreateTable
CREATE TABLE "time_entries" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "client_id" TEXT,
    "project_id" TEXT,
    "task_id" TEXT,
    "work_type" TEXT,
    "billable" BOOLEAN NOT NULL DEFAULT true,
    "kind" "TimeEntryKind" NOT NULL DEFAULT 'CONTRACT',
    "status" "TimeEntryStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "via_timer" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "time_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "running_timers" (
    "user_id" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "client_id" TEXT,
    "project_id" TEXT,
    "task_id" TEXT,

    CONSTRAINT "running_timers_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "hourly_rates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hourly_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loose_hours" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "client_id" TEXT,
    "project_id" TEXT,
    "date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL,
    "billable_minutes" INTEGER,
    "description" TEXT NOT NULL,
    "reason" TEXT,
    "price_agreed" BOOLEAN NOT NULL DEFAULT false,
    "price_agreement" TEXT,
    "notes" TEXT,
    "status" "LooseHoursStatus" NOT NULL DEFAULT 'SUBMITTED',
    "rate_id" TEXT,
    "rate_cents" INTEGER,
    "discount_percent" INTEGER,
    "review_note" TEXT,
    "invoice_request_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loose_hours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loose_hours_events" (
    "id" TEXT NOT NULL,
    "loose_hours_id" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "summary" TEXT NOT NULL,
    "changes" JSONB,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,

    CONSTRAINT "loose_hours_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_requests" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "client_id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "status" "InvoiceRequestStatus" NOT NULL DEFAULT 'OPEN',
    "total_cents" INTEGER NOT NULL,
    "note" TEXT,
    "created_by_id" TEXT,
    "invoiced_at" TIMESTAMP(3),
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "calendar_events_starts_at_ends_at_idx" ON "calendar_events"("starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "calendar_events_owner_id_idx" ON "calendar_events"("owner_id");

-- CreateIndex
CREATE INDEX "calendar_attendees_user_id_idx" ON "calendar_attendees"("user_id");

-- CreateIndex
CREATE INDEX "time_entries_user_id_date_idx" ON "time_entries"("user_id", "date");

-- CreateIndex
CREATE INDEX "time_entries_status_idx" ON "time_entries"("status");

-- CreateIndex
CREATE INDEX "time_entries_project_id_idx" ON "time_entries"("project_id");

-- CreateIndex
CREATE INDEX "time_entries_task_id_idx" ON "time_entries"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "hourly_rates_name_key" ON "hourly_rates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "loose_hours_number_key" ON "loose_hours"("number");

-- CreateIndex
CREATE INDEX "loose_hours_status_idx" ON "loose_hours"("status");

-- CreateIndex
CREATE INDEX "loose_hours_user_id_idx" ON "loose_hours"("user_id");

-- CreateIndex
CREATE INDEX "loose_hours_client_id_idx" ON "loose_hours"("client_id");

-- CreateIndex
CREATE INDEX "loose_hours_invoice_request_id_idx" ON "loose_hours"("invoice_request_id");

-- CreateIndex
CREATE INDEX "loose_hours_events_loose_hours_id_occurred_at_idx" ON "loose_hours_events"("loose_hours_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_requests_number_key" ON "invoice_requests"("number");

-- CreateIndex
CREATE INDEX "invoice_requests_status_idx" ON "invoice_requests"("status");

-- CreateIndex
CREATE INDEX "invoice_requests_client_id_idx" ON "invoice_requests"("client_id");

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_rate_id_fkey" FOREIGN KEY ("rate_id") REFERENCES "hourly_rates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_attendees" ADD CONSTRAINT "calendar_attendees_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_attendees" ADD CONSTRAINT "calendar_attendees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "running_timers" ADD CONSTRAINT "running_timers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours" ADD CONSTRAINT "loose_hours_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours" ADD CONSTRAINT "loose_hours_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours" ADD CONSTRAINT "loose_hours_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours" ADD CONSTRAINT "loose_hours_rate_id_fkey" FOREIGN KEY ("rate_id") REFERENCES "hourly_rates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours" ADD CONSTRAINT "loose_hours_invoice_request_id_fkey" FOREIGN KEY ("invoice_request_id") REFERENCES "invoice_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loose_hours_events" ADD CONSTRAINT "loose_hours_events_loose_hours_id_fkey" FOREIGN KEY ("loose_hours_id") REFERENCES "loose_hours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_requests" ADD CONSTRAINT "invoice_requests_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_requests" ADD CONSTRAINT "invoice_requests_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Bestaande rollen aanvullen (alleen toevoegen, nooit bestaande rechten wijzigen):
-- medewerkers en stagiairs mogen eigen afspraken en verlof in de agenda zetten,
-- en eigen (nog niet goedgekeurde) uren en losse uren corrigeren.
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'eigen'
FROM "roles" r
CROSS JOIN (VALUES ('planning.aanmaken'), ('planning.bewerken'), ('planning.verwijderen')) AS p(perm)
WHERE r."key" IN ('medewerker', 'stagiair', 'freelancer')
ON CONFLICT DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'eigen'
FROM "roles" r
CROSS JOIN (VALUES ('uren.bewerken'), ('uren.verwijderen'), ('losse_uren.bewerken')) AS p(perm)
WHERE r."key" IN ('medewerker', 'stagiair')
ON CONFLICT DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'losse_uren.aanmaken', 'eigen' FROM "roles" r WHERE r."key" IN ('stagiair', 'freelancer')
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'losse_uren.bekijken', 'eigen' FROM "roles" r WHERE r."key" IN ('stagiair', 'freelancer')
ON CONFLICT DO NOTHING;
