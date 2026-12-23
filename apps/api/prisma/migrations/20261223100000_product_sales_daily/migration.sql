-- A read model: sales added up per product per day, kept up to date by the sales-stats reader from order.paid events.
-- Shaped for one question, the dashboard's. It can be emptied and rebuilt from the events at any time.
CREATE TABLE "product_sales_daily" (
    "product_id" INTEGER NOT NULL,
    "day" DATE NOT NULL,
    "units" INTEGER NOT NULL,
    "revenue_cents" BIGINT NOT NULL,
    CONSTRAINT "product_sales_daily_pkey" PRIMARY KEY ("product_id", "day")
);
CREATE INDEX "product_sales_daily_day_idx" ON "product_sales_daily" ("day");
