import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../utils/jwt'

export interface AuthRequest extends Request {
  user?: {
    userId: string
    role: string
  }
}
// Middleware для перевірки автентифікації
export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization
  const queryToken = req.path.endsWith('/telemetry') ? (req.query.token as string | undefined) : undefined // токен у рядку лише для SSE
  const token = queryToken || (authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null)
  if (!token) {
    return res.status(401).json({ message: 'Не авторизовано' })
  }

  try {
    const decoded = verifyAccessToken(token) as { userId: string; role: string }
    req.user = decoded
    next()
  } catch {
    return res.status(401).json({ message: 'Токен недійсний або прострочений' })
  }
}
// Middleware для необов'язкової автентифікації
export const optionalAuthenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const queryToken = req.path.endsWith('/telemetry') ? (req.query.token as string | undefined) : undefined // токен у рядку лише для SSE
  const authHeader = req.headers.authorization
  const token = queryToken || (authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null)

  if (!token) return next()

  try {
    const decoded = verifyAccessToken(token) as { userId: string; role: string }
    req.user = { userId: decoded.userId, role: decoded.role }
  } catch {
  }
  next()
}
// перевірка ролей
export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Доступ заборонено' })
    }
    next()
  }
}
