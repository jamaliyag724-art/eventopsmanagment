-- AlterEnum
ALTER TYPE "ClientActivityKind" ADD VALUE 'REPORT_PUBLISHED';

-- AlterTable
ALTER TABLE "member" ADD COLUMN     "managedAccess" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "client_publication" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "documentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_publication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "client_publication_requestId_createdAt_idx" ON "client_publication"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "client_publication_documentId_idx" ON "client_publication"("documentId");

-- AddForeignKey
ALTER TABLE "client_publication" ADD CONSTRAINT "client_publication_requestId_organizationId_fkey" FOREIGN KEY ("requestId", "organizationId") REFERENCES "client_request"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_publication" ADD CONSTRAINT "client_publication_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

