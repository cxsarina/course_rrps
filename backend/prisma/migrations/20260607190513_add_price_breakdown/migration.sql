-- AlterTable
ALTER TABLE "CustomOrderDetails" ADD COLUMN     "complexityFee" DOUBLE PRECISION,
ADD COLUMN     "markupAmount" DOUBLE PRECISION,
ADD COLUMN     "materialCost" DOUBLE PRECISION,
ADD COLUMN     "priceBreakdown" JSONB,
ADD COLUMN     "timeCost" DOUBLE PRECISION;
