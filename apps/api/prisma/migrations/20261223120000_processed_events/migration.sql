-- Which reader has already handled which event. Written in the same transaction as the reader's work: the unique key
-- refuses a second row for the same pair, so a repeated event changes nothing.
CREATE TABLE "processed_events" (
    "consumer" TEXT NOT NULL,
    "event_id" UUID NOT NULL,
    "processed_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "processed_events_pkey" PRIMARY KEY ("consumer", "event_id")
);
