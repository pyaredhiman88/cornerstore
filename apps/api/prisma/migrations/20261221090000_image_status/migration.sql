-- 25.5: product photos are resized in the background, so an image can be on its way
ALTER TABLE "product_images" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'ready';
ALTER TABLE "product_images" ADD COLUMN "alt" TEXT NOT NULL DEFAULT '';
