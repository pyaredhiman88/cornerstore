-- CreateTable
CREATE TABLE "events" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "page" TEXT,
    "product_id" INTEGER,
    "device" TEXT NOT NULL,
    "source" TEXT,
    "visitor" TEXT,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_days" (
    "day" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "product_id" INTEGER NOT NULL DEFAULT 0,
    "count" INTEGER NOT NULL,

    CONSTRAINT "event_days_pkey" PRIMARY KEY ("day","kind","product_id")
);

-- CreateIndex
CREATE INDEX "events_kind_at_idx" ON "events"("kind", "at");
