-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "ship_city" TEXT,
ADD COLUMN     "ship_country" TEXT,
ADD COLUMN     "ship_line1" TEXT,
ADD COLUMN     "ship_line2" TEXT,
ADD COLUMN     "ship_name" TEXT,
ADD COLUMN     "ship_postcode" TEXT,
ADD COLUMN     "total_cents" INTEGER;

-- CreateTable
CREATE TABLE "order_events" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "by_user_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_events_order_id_idx" ON "order_events"("order_id");

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
