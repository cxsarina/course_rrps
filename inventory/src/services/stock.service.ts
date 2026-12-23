import prisma from '../utils/prisma'

export class InsufficientStockError extends Error {
  constructor(public filamentId: string) {
    super('INSUFFICIENT_STOCK')
  }
}

type Item = { filamentId: string; grams: number }

// Об'єднує позиції з однаковою котушкою в одну
const aggregate = (items: Item[]) => {
  const map = new Map<string, number>()
  for (const it of items) {
    if (!it.filamentId || !(it.grams > 0)) continue
    const sum = (map.get(it.filamentId) || 0) + it.grams
    map.set(it.filamentId, Math.round(sum * 100) / 100)
  }
  return [...map.entries()].map(([filamentId, grams]) => ({ filamentId, grams }))
}

export async function reserveStock(reservationId: string, items: Item[]) {
  const lines = aggregate(items)
  if (lines.length === 0) return { reused: false }

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.stockReservation.count({ where: { reservationId } })
      if (existing > 0) return { reused: true } // ідемпотентність

      for (const l of lines) {
        // умовне зменшення: виконується лише якщо залишку достатньо
        const r = await tx.filament.updateMany({
          where: { id: l.filamentId, isActive: true, weightLeft: { gte: l.grams } },
          data: { weightLeft: { decrement: l.grams } },
        })
        if (r.count === 0) throw new InsufficientStockError(l.filamentId)
      }

      await tx.stockReservation.createMany({
        data: lines.map((l) => ({ reservationId, filamentId: l.filamentId, grams: l.grams })),
      })

      // поріг сповіщення: як і раніше, вимикаємо котушку, коли залишок малий
      for (const l of lines) {
        const f = await tx.filament.findUnique({ where: { id: l.filamentId } })
        if (f && f.isActive && f.weightLeft <= f.minWeightAlert) {
          await tx.filament.update({ where: { id: f.id }, data: { isActive: false } })
        }
      }
      return { reused: false }
    })
  } catch (e: any) {
    if (e?.code === 'P2002') return { reused: true } // паралельний дубль того самого запиту
    throw e
  }
}

export async function releaseStock(reservationId: string) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.stockReservation.findMany({ where: { reservationId, status: 'ACTIVE' } })
    let released = 0
    for (const r of rows) {
      const claimed = await tx.stockReservation.updateMany({
        where: { id: r.id, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      })
      if (claimed.count === 0) continue

      const upd = await tx.filament.update({
        where: { id: r.filamentId },
        data: { weightLeft: { increment: r.grams } },
      })
      if (upd.weightLeft > upd.weightTotal) {
        await tx.filament.update({ where: { id: upd.id }, data: { weightLeft: upd.weightTotal } })
      }
      if (upd.weightLeft > upd.minWeightAlert && !upd.isActive) {
        await tx.filament.update({ where: { id: upd.id }, data: { isActive: true } })
      }
      released++
    }
    return { released }
  })
}

export async function restoreStock(items: Item[]) {
  const lines = aggregate(items)
  return prisma.$transaction(async (tx) => {
    let restored = 0
    for (const l of lines) {
      const exists = await tx.filament.findUnique({ where: { id: l.filamentId }, select: { id: true } })
      if (!exists) continue
      const upd = await tx.filament.update({
        where: { id: l.filamentId },
        data: { weightLeft: { increment: l.grams } },
      })
      if (upd.weightLeft > upd.weightTotal) {
        await tx.filament.update({ where: { id: upd.id }, data: { weightLeft: upd.weightTotal } })
      }
      if (upd.weightLeft > upd.minWeightAlert && !upd.isActive) {
        await tx.filament.update({ where: { id: upd.id }, data: { isActive: true } })
      }
      restored++
    }
    return { restored }
  })
}
