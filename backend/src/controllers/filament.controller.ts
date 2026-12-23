import { Response } from 'express'
import prisma from '../utils/prisma'
import { AuthRequest } from '../middleware/auth.middleware'

// Контролер для роботи з котушками та типами філаменту
export const getFilamentTypes = async (req: AuthRequest, res: Response) => {
  try {
    const types = await prisma.filamentType.findMany({
      include: {
        filaments: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            color: true,
            brand: true,
            weightLeft: true,
            weightTotal: true,
            pricePerGram: true,
            minWeightAlert: true,
          }
        }
      }
    })
    return res.json(types)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати всі котушки
export const getFilaments = async (req: AuthRequest, res: Response) => {
  try {
    const filaments = await prisma.filament.findMany({
      include: {
        filamentType: true
      },
      orderBy: { createdAt: 'desc' }
    })
    return res.json(filaments)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Створити новий тип філаменту
export const createFilamentType = async (req: AuthRequest, res: Response) => {
  try {
    const { material, basePricePerGram } = req.body
    const type = await prisma.filamentType.create({
      data: { material, basePricePerGram }
    })
    return res.status(201).json(type)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Створити нову котушку
export const createFilament = async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      filamentTypeId,
      color,
      brand,
      weightTotal,
      pricePerGram,
      minWeightAlert
    } = req.body

    const filament = await prisma.filament.create({
      data: {
        name,
        filamentTypeId,
        color,
        brand: brand || null,
        weightTotal,
        weightLeft: weightTotal, 
        pricePerGram: pricePerGram || null,
        minWeightAlert: minWeightAlert || 50,
      },
      include: { filamentType: true }
    })
    return res.status(201).json(filament)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити котушку
export const updateFilament = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { name, color, brand, weightLeft, pricePerGram, isActive, minWeightAlert } = req.body

    const existing = await prisma.filament.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Котушку не знайдено' })

    const updateData: any = {
      name,
      color,
      brand,
      weightLeft,
      pricePerGram,
      isActive,
      minWeightAlert,
    }

    if (typeof weightLeft === 'number' && weightLeft > existing.weightTotal) {
      updateData.weightTotal = weightLeft
    }

    const filament = await prisma.filament.update({
      where: { id },
      data: updateData,
      include: { filamentType: true }
    })
    return res.json(filament)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Видалити котушку
export const deleteFilament = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    await prisma.filament.delete({ where: { id } })
    return res.json({ message: 'Котушку видалено' })
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити тип філаменту
export const updateFilamentType = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { basePricePerGram } = req.body

    const type = await prisma.filamentType.update({
      where: { id },
      data: { basePricePerGram: Number(basePricePerGram) }
    })
    return res.json(type)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Отримати доступні котушки для замовлення
export const getAvailableFilaments = async (req: AuthRequest, res: Response) => {
  try {
    const { material } = req.query

    const filaments = await prisma.filament.findMany({
      where: {
        isActive: true,
        weightLeft: { gt: 0 },
        ...(material ? {
          filamentType: {
            material: material as any
          }
        } : {})
      },
      include: {
        filamentType: true
      },
      orderBy: { createdAt: 'desc' }
    })

    return res.json(filaments)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Змінити вагу котушки
export const adjustFilamentWeight = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { delta, reason } = req.body 

    if (typeof delta !== 'number' || delta === 0) {
      return res.status(400).json({ message: 'Вкажіть коректну величину зміни' })
    }

    const filament = await prisma.filament.findUnique({ where: { id } })
    if (!filament) return res.status(404).json({ message: 'Котушку не знайдено' })

    const newWeightLeft = Math.max(0, filament.weightLeft + delta)
    const newWeightTotal = Math.max(filament.weightTotal, newWeightLeft)

    const updated = await prisma.filament.update({
      where: { id },
      data: {
        weightLeft: newWeightLeft,
        weightTotal: newWeightTotal,
        ...(newWeightLeft <= filament.minWeightAlert && { isActive: false }),
        ...(newWeightLeft > filament.minWeightAlert && !filament.isActive && { isActive: true }),
      },
      include: { filamentType: true }
    })

    console.log(`[СКЛАД] Котушка ${filament.name}: ${delta > 0 ? '+' : ''}${delta}г (${reason || 'без причини'})`)

    return res.json(updated)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}