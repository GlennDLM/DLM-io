-- CreateEnum
CREATE TYPE "ToolKind" AS ENUM ('EXTERNAL', 'INTERNAL');

-- CreateEnum
CREATE TYPE "ToolOpenMode" AS ENUM ('NEW_TAB', 'EMBED');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('DRAFT', 'ACTIVE', 'REVOKED', 'EXPIRED');

-- AlterTable
ALTER TABLE "external_tools" ADD COLUMN     "category" TEXT,
ADD COLUMN     "discipline_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "internal_key" TEXT,
ADD COLUMN     "kind" "ToolKind" NOT NULL DEFAULT 'EXTERNAL',
ADD COLUMN     "open_mode" "ToolOpenMode" NOT NULL DEFAULT 'NEW_TAB',
ADD COLUMN     "role_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "tool_favorites" (
    "user_id" TEXT NOT NULL,
    "tool_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tool_favorites_pkey" PRIMARY KEY ("user_id","tool_id")
);

-- CreateTable
CREATE TABLE "transfers" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "title" TEXT,
    "message" TEXT,
    "recipients" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sender_id" TEXT NOT NULL,
    "client_id" TEXT,
    "project_id" TEXT,
    "status" "TransferStatus" NOT NULL DEFAULT 'DRAFT',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "password_hash" TEXT,
    "total_bytes" BIGINT NOT NULL DEFAULT 0,
    "notify_on_download" BOOLEAN NOT NULL DEFAULT true,
    "files_deleted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_files" (
    "id" TEXT NOT NULL,
    "transfer_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" BIGINT NOT NULL,
    "content_type" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3),

    CONSTRAINT "transfer_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_downloads" (
    "id" TEXT NOT NULL,
    "transfer_id" TEXT NOT NULL,
    "file_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_hash" TEXT,
    "user_agent" TEXT,

    CONSTRAINT "transfer_downloads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "transfers_token_key" ON "transfers"("token");

-- CreateIndex
CREATE INDEX "transfers_sender_id_created_at_idx" ON "transfers"("sender_id", "created_at");

-- CreateIndex
CREATE INDEX "transfers_status_expires_at_idx" ON "transfers"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_files_storage_key_key" ON "transfer_files"("storage_key");

-- CreateIndex
CREATE INDEX "transfer_files_transfer_id_idx" ON "transfer_files"("transfer_id");

-- CreateIndex
CREATE INDEX "transfer_downloads_transfer_id_at_idx" ON "transfer_downloads"("transfer_id", "at");

-- CreateIndex
CREATE UNIQUE INDEX "external_tools_internal_key_key" ON "external_tools"("internal_key");

-- AddForeignKey
ALTER TABLE "tool_favorites" ADD CONSTRAINT "tool_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tool_favorites" ADD CONSTRAINT "tool_favorites_tool_id_fkey" FOREIGN KEY ("tool_id") REFERENCES "external_tools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_files" ADD CONSTRAINT "transfer_files_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_downloads" ADD CONSTRAINT "transfer_downloads_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_downloads" ADD CONSTRAINT "transfer_downloads_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "transfer_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rechten voor de transfertool aan bestaande rollen toevoegen (alleen toevoegen):
-- admin alles; medewerkers hun eigen transfers.
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'alles' FROM "roles" r
CROSS JOIN (VALUES ('transfers.bekijken'), ('transfers.aanmaken'), ('transfers.verwijderen')) AS p(perm)
WHERE r."key" = 'admin'
ON CONFLICT DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission", "scope")
SELECT r."id", p.perm, 'eigen' FROM "roles" r
CROSS JOIN (VALUES ('transfers.bekijken'), ('transfers.aanmaken'), ('transfers.verwijderen')) AS p(perm)
WHERE r."key" = 'medewerker'
ON CONFLICT DO NOTHING;
