-- AlterTable
ALTER TABLE "transfers" ADD COLUMN     "failed_password_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "password_locked_until" TIMESTAMP(3);

