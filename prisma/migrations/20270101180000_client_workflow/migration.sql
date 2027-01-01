-- CreateEnum
CREATE TYPE "ClientRequestStatus" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'PROPOSAL_SENT', 'REVISION_REQUESTED', 'APPROVED', 'CONVERTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ClientProposalStatus" AS ENUM ('SENT', 'APPROVED', 'REVISION_REQUESTED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "client_request" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "eventId" TEXT,
    "title" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "city" TEXT NOT NULL,
    "venueName" TEXT,
    "guestCount" INTEGER NOT NULL,
    "budgetPaise" INTEGER NOT NULL,
    "services" TEXT[],
    "notes" TEXT,
    "phone" TEXT,
    "status" "ClientRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_proposal" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "lines" JSONB NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "notes" TEXT,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "status" "ClientProposalStatus" NOT NULL DEFAULT 'SENT',
    "responseNote" TEXT,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_proposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_intake" (
    "organizationId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "client_intake_pkey" PRIMARY KEY ("organizationId")
);

-- CreateIndex
CREATE INDEX "client_request_organizationId_status_createdAt_idx" ON "client_request"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "client_request_customerId_createdAt_idx" ON "client_request"("customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "client_request_id_organizationId_key" ON "client_request"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "client_request_eventId_organizationId_key" ON "client_request"("eventId", "organizationId");

-- CreateIndex
CREATE INDEX "client_proposal_organizationId_requestId_idx" ON "client_proposal"("organizationId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "client_proposal_requestId_version_key" ON "client_proposal"("requestId", "version");

-- AddForeignKey
ALTER TABLE "client_request" ADD CONSTRAINT "client_request_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_request" ADD CONSTRAINT "client_request_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_request" ADD CONSTRAINT "client_request_eventId_organizationId_fkey" FOREIGN KEY ("eventId", "organizationId") REFERENCES "event"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_proposal" ADD CONSTRAINT "client_proposal_requestId_organizationId_fkey" FOREIGN KEY ("requestId", "organizationId") REFERENCES "client_request"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_intake" ADD CONSTRAINT "client_intake_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

