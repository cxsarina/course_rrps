import prisma from '../utils/prisma'

const STOCK_BUFFER = 1.2 

export const calculateStockDeduction = (baseWeightG: number, quantity: number) => {
  return Math.round(baseWeightG * quantity * STOCK_BUFFER * 100) / 100
}

export const deductFilamentStock = async (filamentId: string, weightG: number) => {
  if (!filamentId || !weightG) return

  const filament = await prisma.filament.findUnique({ where: { id: filamentId } })
  if (!filament) return

  const newWeightLeft = Math.max(0, filament.weightLeft - weightG)

  await prisma.filament.update({
    where: { id: filamentId },
    data: {
      weightLeft: newWeightLeft,
      ...(newWeightLeft <= filament.minWeightAlert && { isActive: false }),
    }
  })
}

export const restoreFilamentStock = async (filamentId: string, weightG: number) => {
  if (!filamentId || !weightG) return

  const filament = await prisma.filament.findUnique({ where: { id: filamentId } })
  if (!filament) return

  const newWeightLeft = Math.min(filament.weightTotal, filament.weightLeft + weightG)

  await prisma.filament.update({
    where: { id: filamentId },
    data: {
      weightLeft: newWeightLeft,
      ...(newWeightLeft > filament.minWeightAlert && !filament.isActive && { isActive: true }),
    }
  })
}