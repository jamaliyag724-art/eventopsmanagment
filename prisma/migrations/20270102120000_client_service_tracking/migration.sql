-- CreateEnum
CREATE TYPE "ClientServiceStatus" AS ENUM ('NOT_IN_SCOPE', 'PENDING', 'SOURCING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');

-- CreateTable
CREATE TABLE "client_service" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "status" "ClientServiceStatus" NOT NULL DEFAULT 'PENDING',
    "targetDate" DATE,
    "customerUpdate" TEXT,
    "eventVendorId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_service_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "client_service_organizationId_requestId_idx" ON "client_service"("organizationId", "requestId");

-- CreateIndex
CREATE INDEX "client_service_eventVendorId_idx" ON "client_service"("eventVendorId");

-- CreateIndex
CREATE UNIQUE INDEX "client_service_requestId_service_key" ON "client_service"("requestId", "service");

-- AddForeignKey
ALTER TABLE "client_service" ADD CONSTRAINT "client_service_requestId_organizationId_fkey" FOREIGN KEY ("requestId", "organizationId") REFERENCES "client_request"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_service" ADD CONSTRAINT "client_service_eventVendorId_fkey" FOREIGN KEY ("eventVendorId") REFERENCES "event_vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

