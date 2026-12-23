import { Router, Request, Response, NextFunction } from 'express'
import { reserveStock, releaseStock, restoreStock, InsufficientStockError } from '../services/stock.service'

const router = Router()

// Внутрішні виклики дозволені лише зі службовим ключем
const internalOnly = (req: Request, res: Response, next: NextFunction) => {
  if (!process.env.INTERNAL_KEY || req.headers['x-internal-key'] !== process.env.INTERNAL_KEY) {
    return res.status(403).json({ message: 'Лише для внутрішніх викликів' })
  }
  next()
}

router.post('/reservations', internalOnly, async (req: Request, res: Response) => {
  const { reservationId, items } = req.body || {}
  if (!reservationId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Потрібні reservationId та items' })
  }
  try {
    const result = await reserveStock(String(reservationId), items)
    return res.status(201).json(result)
  } catch (e: any) {
    if (e instanceof InsufficientStockError) {
      return res.status(409).json({ message: 'Недостатньо філаменту', filamentId: e.filamentId })
    }
    console.error('Помилка резервування:', e)
    return res.status(500).json({ message: 'Помилка сервера' })
  }
})

router.delete('/reservations/:reservationId', internalOnly, async (req: Request, res: Response) => {
  try {
    const result = await releaseStock(req.params.reservationId as string)
    return res.json(result)
  } catch (e) {
    console.error('Помилка повернення:', e)
    return res.status(500).json({ message: 'Помилка сервера' })
  }
})

router.post('/restore', internalOnly, async (req: Request, res: Response) => {
  const { items } = req.body || {}
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Потрібен items' })
  }
  try {
    return res.json(await restoreStock(items))
  } catch (e) {
    console.error('Помилка відновлення:', e)
    return res.status(500).json({ message: 'Помилка сервера' })
  }
})
export default router

