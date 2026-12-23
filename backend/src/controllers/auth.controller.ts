import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import prisma from '../utils/prisma'
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt'

// Реєстрація
export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return res.status(400).json({ message: 'Користувач з таким email вже існує' })
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const user = await prisma.user.create({
      data: { email, password: hashedPassword, firstName, lastName, phone }
    })

    await prisma.orderGroup.updateMany({
      where: { guestEmail: email, userId: null },
      data: { userId: user.id, guestEmail: null }
    })

    const accessToken = generateAccessToken(user.id, user.role)
    const refreshToken = generateRefreshToken(user.id)

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    return res.status(201).json({
      accessToken,
      user: { id: user.id, email: user.email, firstName: user.firstName, role: user.role, phone: user.phone }
    })
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Логін
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !user.password) {
      return res.status(400).json({ message: 'Невірний email або пароль' })
    }

    const isValid = await bcrypt.compare(password, user.password)
    if (!isValid) {
      return res.status(400).json({ message: 'Невірний email або пароль' })
    }

    await prisma.orderGroup.updateMany({
      where: { guestEmail: email, userId: null },
      data: { userId: user.id, guestEmail: null }
    })

    const accessToken = generateAccessToken(user.id, user.role)
    const refreshToken = generateRefreshToken(user.id)

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    return res.json({
      accessToken,
      user: { id: user.id, email: user.email, firstName: user.firstName, role: user.role, phone: user.phone }
    })
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Оновлення токену
export const refresh = async (req: Request, res: Response) => {
  try {
    const token = req.cookies.refreshToken
    if (!token) return res.status(401).json({ message: 'Не авторизовано' })

    const decoded = verifyRefreshToken(token) as { userId: string }
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } })
    if (!user) return res.status(401).json({ message: 'Користувача не знайдено' })

    const accessToken = generateAccessToken(user.id, user.role)
    return res.json({ accessToken })
  } catch {
    return res.status(401).json({ message: 'Токен недійсний' })
  }
}

// Вихід
export const logout = (req: Request, res: Response) => {
  res.clearCookie('refreshToken')
  return res.json({ message: 'Вихід успішний' })
}