import prisma from './src/utils/prisma'
import { deductFilamentStock } from './src/services/filament-stock.service'

async function main() {
  const f = await prisma.filament.findFirst({ where: { isActive: true } })
  if (!f) throw new Error('Немає активного філаменту')
  const N = 20, G = 30
  const reset = () => prisma.filament.update({
    where: { id: f.id }, data: { weightLeft: 1000, weightTotal: 1000, isActive: true },
  })

  // СТАРИЙ алгоритм: читання -> обчислення -> запис
  await reset()
  await Promise.all(Array.from({ length: N }, () => deductFilamentStock(f.id, G)))
  const a = await prisma.filament.findUnique({ where: { id: f.id } })
  console.log(JSON.stringify({ algorithm: 'old', requests: N, gramsEach: G, expectedLeft: 1000 - N * G, actualLeft: a?.weightLeft }))

  // НОВИЙ алгоритм: резервування в Inventory
  await reset()
  const key = process.env.INTERNAL_KEY || 'fabbly-internal-dev-key'
  const codes = await Promise.all(Array.from({ length: N }, (_, i) =>
    fetch('http://localhost:5002/internal/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-internal-key': key },
      body: JSON.stringify({ reservationId: `race-${Date.now()}-${i}`, items: [{ filamentId: f.id, grams: G }] }),
    }).then((r) => r.status)))
  const b = await prisma.filament.findUnique({ where: { id: f.id } })
  console.log(JSON.stringify({ algorithm: 'new', requests: N, gramsEach: G, expectedLeft: 1000 - N * G, actualLeft: b?.weightLeft, statuses: [...new Set(codes)] }))

  await reset()
  await prisma.$disconnect()
}
main()
