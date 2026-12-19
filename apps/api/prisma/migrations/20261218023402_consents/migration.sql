-- CreateTable
CREATE TABLE "consents" (
    "id" SERIAL NOT NULL,
    "consent_id" TEXT NOT NULL,
    "marketing" BOOLEAN NOT NULL,
    "version" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consents_consent_id_idx" ON "consents"("consent_id");
