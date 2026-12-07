-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "quote_id" TEXT;

-- CreateIndex
CREATE INDEX "projects_quote_id_idx" ON "projects"("quote_id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

