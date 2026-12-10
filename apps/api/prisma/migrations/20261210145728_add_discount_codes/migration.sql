-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "discount_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "discount_code" TEXT,
ADD COLUMN     "discount_percent" INTEGER;

-- CreateTable
CREATE TABLE "discount_codes" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "percent" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discount_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_discounts" (
    "user_id" INTEGER NOT NULL,
    "discount_code_id" INTEGER NOT NULL,

    CONSTRAINT "cart_discounts_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "discount_codes_code_key" ON "discount_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "orders_user_id_discount_code_key" ON "orders"("user_id", "discount_code");

-- AddForeignKey
ALTER TABLE "cart_discounts" ADD CONSTRAINT "cart_discounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_discounts" ADD CONSTRAINT "cart_discounts_discount_code_id_fkey" FOREIGN KEY ("discount_code_id") REFERENCES "discount_codes"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Added by hand: limits Prisma's schema cannot express
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_percent_check" CHECK (percent BETWEEN 1 AND 100);
ALTER TABLE "orders" ADD CONSTRAINT "orders_discount_cents_check" CHECK (discount_cents >= 0);
