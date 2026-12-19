-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "tax_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tax_rate" TEXT,
ADD COLUMN     "tax_region" TEXT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "shipping_tax_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tax_calculation_id" TEXT,
ADD COLUMN     "tax_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tax_transaction_id" TEXT;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "tax_code" TEXT NOT NULL DEFAULT 'txcd_99999999';

-- AlterTable
ALTER TABLE "refunds" ADD COLUMN     "tax_cents" INTEGER NOT NULL DEFAULT 0;
