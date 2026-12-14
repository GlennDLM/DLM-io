-- CreateEnum
CREATE TYPE "WebsiteStatus" AS ENUM ('PLANNED', 'BRIEFING', 'DESIGN', 'DEVELOPMENT', 'REVIEW', 'LIVE', 'OFFLINE');

-- CreateEnum
CREATE TYPE "MaintenanceFrequency" AS ENUM ('NONE', 'MONTHLY', 'QUARTERLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "WebsitePageStatus" AS ENUM ('TODO', 'CONTENT', 'DESIGN', 'BUILD', 'REVIEW', 'DONE');

-- AlterTable
ALTER TABLE "client_websites" ADD COLUMN     "created_by_id" TEXT,
ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "in_portfolio" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "launched_at" DATE,
ADD COLUMN     "lead_id" TEXT,
ADD COLUMN     "maintenance" "MaintenanceFrequency" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "maintenance_assignee_id" TEXT,
ADD COLUMN     "maintenance_task_for" DATE,
ADD COLUMN     "next_maintenance_at" DATE,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "platform" TEXT,
ADD COLUMN     "portfolio_image_id" TEXT,
ADD COLUMN     "portfolio_text" TEXT,
ADD COLUMN     "project_id" TEXT,
ADD COLUMN     "staging_url" TEXT,
ADD COLUMN     "status" "WebsiteStatus" NOT NULL DEFAULT 'LIVE',
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "stored_files" ADD COLUMN     "website_id" TEXT;

-- CreateTable
CREATE TABLE "website_briefings" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "goals" TEXT,
    "audience" TEXT,
    "style" TEXT,
    "examples" TEXT,
    "features" TEXT,
    "content" TEXT,
    "other" TEXT,
    "finalized_at" TIMESTAMP(3),
    "updated_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "website_briefings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "website_pages" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "title" TEXT NOT NULL,
    "path" TEXT,
    "status" "WebsitePageStatus" NOT NULL DEFAULT 'TODO',
    "assignee_id" TEXT,
    "note" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "website_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "items" TEXT[],
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_runs" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "performed_at" DATE NOT NULL,
    "performed_by_id" TEXT,
    "performed_by_name" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "website_events" (
    "id" TEXT NOT NULL,
    "website_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "website_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "website_briefings_website_id_key" ON "website_briefings"("website_id");

-- CreateIndex
CREATE INDEX "website_pages_website_id_sort_order_idx" ON "website_pages"("website_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_templates_name_key" ON "maintenance_templates"("name");

-- CreateIndex
CREATE INDEX "maintenance_runs_website_id_performed_at_idx" ON "maintenance_runs"("website_id", "performed_at");

-- CreateIndex
CREATE INDEX "website_events_website_id_created_at_idx" ON "website_events"("website_id", "created_at");

-- CreateIndex
CREATE INDEX "client_websites_status_idx" ON "client_websites"("status");

-- CreateIndex
CREATE INDEX "client_websites_next_maintenance_at_idx" ON "client_websites"("next_maintenance_at");

-- CreateIndex
CREATE INDEX "stored_files_website_id_idx" ON "stored_files"("website_id");

-- AddForeignKey
ALTER TABLE "client_websites" ADD CONSTRAINT "client_websites_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_websites" ADD CONSTRAINT "client_websites_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_websites" ADD CONSTRAINT "client_websites_maintenance_assignee_id_fkey" FOREIGN KEY ("maintenance_assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_briefings" ADD CONSTRAINT "website_briefings_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_pages" ADD CONSTRAINT "website_pages_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_pages" ADD CONSTRAINT "website_pages_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "website_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_pages" ADD CONSTRAINT "website_pages_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_runs" ADD CONSTRAINT "maintenance_runs_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_events" ADD CONSTRAINT "website_events_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "client_websites"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rechten werkplek Webdesign voor bestaande rollen (alleen toevoegen)
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('webdesign.bekijken'), ('webdesign.aanmaken'), ('webdesign.bewerken'), ('webdesign.verwijderen'), ('webdesign.herstellen')) AS p(perm)
WHERE r."key" = 'admin'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'team' FROM "roles" r
CROSS JOIN (VALUES ('webdesign.bekijken'), ('webdesign.aanmaken'), ('webdesign.bewerken')) AS p(perm)
WHERE r."key" = 'teamlead'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", 'webdesign.bekijken', 'toegewezen' FROM "roles" r WHERE r."key" = 'projectleider'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'vakgebied' FROM "roles" r
CROSS JOIN (VALUES ('webdesign.bekijken'), ('webdesign.aanmaken'), ('webdesign.bewerken')) AS p(perm)
WHERE r."key" = 'medewerker'
ON CONFLICT DO NOTHING;
