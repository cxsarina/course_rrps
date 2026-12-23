import { Response, Request } from 'express'
import prisma from '../utils/prisma'
import { AuthRequest } from '../middleware/auth.middleware'
import { uploadToCloudinary } from '../services/cloudinary.service'

export const saveCatalogSlicedFile = async (req: AuthRequest, res: Response) => {
  try {
    const catalogItemId = req.params.id as string
    const material = req.body.material as string
    
    if (!req.file || !material) {
      return res.status(400).json({ message: 'Необхідно завантажити файл та вказати матеріал' })
    }

    const fileUrl = await uploadToCloudinary(req.file.buffer, req.file.originalname)

    const slicedFile = await prisma.catalogSlicedFile.upsert({
      where: {
        catalogItemId_material: {
          catalogItemId,
          material
        }
      },
      update: { fileUrl },
      create: {
        catalogItemId,
        material,
        fileUrl
      }
    })

    return res.json({ message: 'Файл успішно завантажено в хмару та прив\'язано', slicedFile })
  } catch (err) {
    const error = err as Error
    return res.status(500).json({ message: `Помилка завантаження: ${error.message}` })
  }
}

// Отримати всі активні товари
export const getCatalogItems = async (req: AuthRequest, res: Response) => {
  try {
    const items = await prisma.catalogItem.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    })
    return res.json(items)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати всі товари (для адміна)
export const getAllCatalogItems = async (req: AuthRequest, res: Response) => {
  try {
    const items = await prisma.catalogItem.findMany({
      orderBy: { createdAt: 'desc' },
      include: { 
        slicedFiles: true 
      }
    })
    return res.json(items)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати один товар
export const getCatalogItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const item = await prisma.catalogItem.findUnique({
      where: { id },
      include: {
        slicedFiles: true,
        reviews: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    })
    if (!item) return res.status(404).json({ message: 'Товар не знайдено' })
    return res.json(item)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Створити товар
export const createCatalogItem = async (req: AuthRequest, res: Response) => {
  try {
    const {
      name, description, imageUrls,
      price, availableMaterials,
      infill, weight, printTime
    } = req.body

    const item = await prisma.catalogItem.create({
      data: {
        name,
        description,
        imageUrls: imageUrls || [],
        price: Number(price),
        availableMaterials: availableMaterials || ['PLA'],
        infill: Number(infill),
        weight: Number(weight),
        printTime: Number(printTime),
      }
    })
    return res.status(201).json(item)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Оновити товар
export const updateCatalogItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { name, description, imageUrls, price, availableMaterials, infill, weight, printTime, isActive } = req.body

    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (description !== undefined) updateData.description = description
    if (imageUrls !== undefined) updateData.imageUrls = imageUrls
    if (price !== undefined) updateData.price = Number(price)
    if (availableMaterials !== undefined) updateData.availableMaterials = availableMaterials
    if (infill !== undefined) updateData.infill = Number(infill)
    if (weight !== undefined) updateData.weight = Number(weight)
    if (printTime !== undefined) updateData.printTime = Number(printTime)
    if (isActive !== undefined) updateData.isActive = isActive

    const item = await prisma.catalogItem.update({
      where: { id },
      data: updateData
    })
    return res.json(item)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати налаштування ціноутворення
export const getPriceSettings = async (req: Request, res: Response) => {
  try {
    const settings = await prisma.priceSettings.findFirst({
      orderBy: { updatedAt: 'desc' }
    })
    return res.json(settings || {
      pricePerHour: 20,
      markupPercent: 30,
      depositPercent: 50,
      complexityMarkup: 0.3,
      timeMarginPercent: 20,
      electricityPerHour: 5
    })
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Видалити товар
export const deleteCatalogItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    await prisma.catalogItem.delete({ where: { id } })
    return res.json({ message: 'Товар видалено' })
  } catch (err: any) {
    if (err.code === 'P2003') {
      return res.status(400).json({ 
        message: 'Не можна видалити товар, який вже є в замовленнях. Рекомендуємо просто "Сховати" його.' 
      })
    }
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити налаштування ціноутворення (адмін)
export const updatePriceSettings = async (req: AuthRequest, res: Response) => {
  try {
    const {
      pricePerHour,
      markupPercent,
      depositPercent,
      complexityMarkup,
      timeMarginPercent,
      electricityPerHour,
    } = req.body

    if (!req.user) {
      return res.status(401).json({ message: 'Не авторизовано' })
    }

    const values = {
      pricePerHour: Number(pricePerHour),
      markupPercent: Number(markupPercent),
      depositPercent: Number(depositPercent),
      complexityMarkup: Number(complexityMarkup),
      timeMarginPercent: Number(timeMarginPercent),
      electricityPerHour: Number(electricityPerHour),
    }

    if (Object.values(values).some(v => isNaN(v))) {
      return res.status(400).json({ message: 'Некоректні числові значення' })
    }

    const settings = await prisma.priceSettings.create({
      data: {
        ...values,
        updatedById: req.user.userId,
      }
    })

    return res.json(settings)
  } catch (err) {
    console.error('Помилка збереження налаштувань:', err)
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}