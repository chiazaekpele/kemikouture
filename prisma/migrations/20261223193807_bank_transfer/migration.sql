-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "payerReference" TEXT,
ADD COLUMN     "receiptImageId" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3);
