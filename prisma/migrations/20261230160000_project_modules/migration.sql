-- AlterTable
ALTER TABLE "user" ADD COLUMN     "disabledAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "demoPlan" TEXT NOT NULL DEFAULT 'FREE',
ADD COLUMN     "disabledAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "document" ADD COLUMN     "payload" BYTEA;

-- CreateTable
CREATE TABLE "incident" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "incident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_enquiry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contact_enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demo_payment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SIMULATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demo_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public_page_view" (
    "day" DATE NOT NULL,
    "path" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "public_page_view_pkey" PRIMARY KEY ("day","path")
);

-- CreateIndex
CREATE INDEX "incident_organizationId_status_createdAt_idx" ON "incident"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "contact_enquiry_status_createdAt_idx" ON "contact_enquiry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "demo_payment_organizationId_createdAt_idx" ON "demo_payment"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "incident" ADD CONSTRAINT "incident_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident" ADD CONSTRAINT "incident_eventId_organizationId_fkey" FOREIGN KEY ("eventId", "organizationId") REFERENCES "event"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demo_payment" ADD CONSTRAINT "demo_payment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
