-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "activationDate" TIMESTAMP(3),
ADD COLUMN     "deactivationDate" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Banner_activationDate_idx" ON "Banner"("activationDate");

-- CreateIndex
CREATE INDEX "Banner_deactivationDate_idx" ON "Banner"("deactivationDate");
