/*
  Warnings:

  - Added the required column `material` to the `CatalogOrderItem` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "CatalogOrderItem" ADD COLUMN     "material" "FilamentMaterial" NOT NULL;

-- AlterTable
ALTER TABLE "CustomOrderDetails" ADD COLUMN     "slicedFileUrl" TEXT;

-- AlterTable
ALTER TABLE "OrderGroup" ADD COLUMN     "guestEmail" TEXT;

-- AlterTable
ALTER TABLE "Printer" ADD COLUMN     "serialNumber" TEXT;

-- CreateTable
CREATE TABLE "CatalogSlicedFile" (
    "id" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CatalogSlicedFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CatalogSlicedFile_catalogItemId_material_key" ON "CatalogSlicedFile"("catalogItemId", "material");

-- AddForeignKey
ALTER TABLE "CatalogSlicedFile" ADD CONSTRAINT "CatalogSlicedFile_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
