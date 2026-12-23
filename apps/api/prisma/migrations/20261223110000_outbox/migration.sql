-- The outbox: events waiting to be sent. A row is written in the same transaction as the change it describes, so the
-- change and its event are saved together or not at all. The relay (src/relay.js) sends each row to Kafka and marks it.
CREATE TABLE "outbox" (
    "id" BIGSERIAL PRIMARY KEY,
    "event_id" UUID NOT NULL UNIQUE,
    "topic" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "published_at" TIMESTAMPTZ
);
-- the relay's question, "what's waiting?", answered from a small index of only the unsent rows
CREATE INDEX "outbox_unpublished_idx" ON "outbox" ("id") WHERE "published_at" IS NULL;
