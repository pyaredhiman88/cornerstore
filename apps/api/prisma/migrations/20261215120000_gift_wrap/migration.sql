-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "gift_note" TEXT,
ADD COLUMN     "gift_wrap" BOOLEAN NOT NULL DEFAULT false;
