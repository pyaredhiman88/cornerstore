-- Add the column empty, fill it from each name, then make it required and unique
ALTER TABLE "products" ADD COLUMN "slug" TEXT;
UPDATE "products" SET "slug" = trim(both '-' from regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g'));
ALTER TABLE "products" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");
