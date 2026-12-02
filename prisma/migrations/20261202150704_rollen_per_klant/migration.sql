-- AlterTable
ALTER TABLE "client_members" ADD COLUMN     "role" TEXT;

-- CreateTable
CREATE TABLE "client_member_disciplines" (
    "client_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "discipline_id" TEXT NOT NULL,

    CONSTRAINT "client_member_disciplines_pkey" PRIMARY KEY ("client_id","user_id","discipline_id")
);

-- CreateIndex
CREATE INDEX "client_member_disciplines_discipline_id_idx" ON "client_member_disciplines"("discipline_id");

-- AddForeignKey
ALTER TABLE "client_member_disciplines" ADD CONSTRAINT "client_member_disciplines_client_id_user_id_fkey" FOREIGN KEY ("client_id", "user_id") REFERENCES "client_members"("client_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_member_disciplines" ADD CONSTRAINT "client_member_disciplines_discipline_id_fkey" FOREIGN KEY ("discipline_id") REFERENCES "disciplines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
