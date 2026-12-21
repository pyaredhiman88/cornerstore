-- 25.11: the webhook stores the event and answers; a job does the work
ALTER TABLE "webhook_events" ADD COLUMN "payload" JSONB;
ALTER TABLE "webhook_events" ADD COLUMN "processed_at" TIMESTAMPTZ(6);
-- every event stored before today was handled inside its request
UPDATE "webhook_events" SET "processed_at" = "received_at";
