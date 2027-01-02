-- CreateEnum
CREATE TYPE "ClientActivitySide" AS ENUM ('CUSTOMER', 'AGENCY');

-- CreateEnum
CREATE TYPE "ClientActivityKind" AS ENUM ('MESSAGE', 'REQUEST_SUBMITTED', 'REQUEST_REVIEWED', 'REQUEST_DECLINED', 'PROPOSAL_SENT', 'PROPOSAL_APPROVED', 'REVISION_REQUESTED', 'EVENT_CREATED', 'SERVICE_PLAN_READY', 'SERVICE_UPDATED');

-- CreateTable
CREATE TABLE "client_activity" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "actorId" TEXT,
    "recipient" "ClientActivitySide" NOT NULL,
    "kind" "ClientActivityKind" NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_activity_read" (
    "activityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_activity_read_pkey" PRIMARY KEY ("activityId","userId")
);

-- CreateIndex
CREATE INDEX "client_activity_organizationId_recipient_createdAt_idx" ON "client_activity"("organizationId", "recipient", "createdAt");

-- CreateIndex
CREATE INDEX "client_activity_requestId_createdAt_idx" ON "client_activity"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "client_activity_actorId_createdAt_idx" ON "client_activity"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "client_activity_read_userId_idx" ON "client_activity_read"("userId");

-- AddForeignKey
ALTER TABLE "client_activity" ADD CONSTRAINT "client_activity_requestId_organizationId_fkey" FOREIGN KEY ("requestId", "organizationId") REFERENCES "client_request"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_activity" ADD CONSTRAINT "client_activity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_activity_read" ADD CONSTRAINT "client_activity_read_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "client_activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_activity_read" ADD CONSTRAINT "client_activity_read_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

