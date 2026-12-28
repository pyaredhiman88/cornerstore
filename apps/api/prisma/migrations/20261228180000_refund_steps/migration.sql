-- The steps after a refund succeeds, ticked off one by one
ALTER TABLE "refunds" ADD COLUMN "tax_reversed_at" TIMESTAMPTZ(6), ADD COLUMN "notice_at" TIMESTAMPTZ(6);

-- Refunds that finished before today had their steps: a late repeat of Stripe's message must not email anyone again
UPDATE "refunds" SET "tax_reversed_at" = now(), "notice_at" = now() WHERE "status" = 'succeeded';
