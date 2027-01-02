CREATE TABLE "client_payment_installment" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "dueAt" DATE NOT NULL,
    "demoPaidAt" TIMESTAMP(3),
    "verifiedPaidAt" TIMESTAMP(3),
    "verifiedMethod" TEXT,
    "verifiedRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "client_payment_installment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "client_payment_installment_amount_check" CHECK ("amountPaise" BETWEEN 1 AND 1000000000),
    CONSTRAINT "client_payment_installment_position_check" CHECK ("position" BETWEEN 1 AND 6),
    CONSTRAINT "client_payment_installment_verified_check" CHECK (
        ("verifiedPaidAt" IS NULL AND "verifiedMethod" IS NULL AND "verifiedRef" IS NULL) OR
        ("verifiedPaidAt" IS NOT NULL AND "verifiedMethod" IS NOT NULL AND "verifiedRef" IS NOT NULL AND "verifiedMethod" IN ('UPI', 'BANK_TRANSFER', 'CASH'))
    )
);
CREATE UNIQUE INDEX "client_payment_installment_requestId_position_key" ON "client_payment_installment"("requestId", "position");
CREATE UNIQUE INDEX "client_payment_installment_organizationId_verifiedRef_key" ON "client_payment_installment"("organizationId", "verifiedRef");
CREATE INDEX "client_payment_installment_organizationId_requestId_idx" ON "client_payment_installment"("organizationId", "requestId");
ALTER TABLE "client_payment_installment" ADD CONSTRAINT "client_payment_installment_requestId_organizationId_fkey" FOREIGN KEY ("requestId", "organizationId") REFERENCES "client_request"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
