import { Response } from 'express'
import prisma from '../utils/prisma'
import { AuthRequest } from '../middleware/auth.middleware'

// Отримати профіль користувача
export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        createdAt: true,
      }
    })
    return res.json(user)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити профіль користувача
export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const { firstName, lastName, phone } = req.body
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: { firstName, lastName, phone },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
      }
    })
    return res.json(user)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Отримати всіх користувачів (для адміна)
export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' }
    })
    return res.json(users)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити роль користувача (для адміна)
export const updateUserRole = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { role } = req.body

    if (id === req.user!.userId) {
      return res.status(400).json({ message: 'Не можна змінити власну роль' })
    }

    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      }
    })
    return res.json(user)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}