-- CreateTable
CREATE TABLE "StockReservation" (
    "id" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "filamentId" TEXT NOT NULL,
    "grams" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StockReservation_reservationId_filamentId_key" ON "StockReservation"("reservationId", "filamentId");
