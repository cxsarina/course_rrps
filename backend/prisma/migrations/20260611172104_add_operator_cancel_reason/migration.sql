-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancelReason" TEXT;

-- AlterTable
ALTER TABLE "OrderGroup" ADD COLUMN     "cancelReason" TEXT;
