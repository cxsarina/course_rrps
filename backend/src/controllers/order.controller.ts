import { Response } from 'express'
import prisma from '../utils/prisma'
import { AuthRequest } from '../middleware/auth.middleware'
import { calculateStockDeduction } from '../services/filament-stock.service'
import { reserveStock, releaseReservation, restoreFilamentStock } from '../services/inventory.client'

// Створити замовлення з кошика
export const createOrderGroup = async (req: AuthRequest, res: Response) => {
  try {
    const {
      items,
      deliveryAddress,
      deliveryService,
      totalPrice,
      guestEmail,
      guestPhone,
    } = req.body

    if (!guestPhone?.trim()) {
      return res.status(400).json({ message: 'Вкажіть номер телефону для зв\'язку' })
    }

    if (!req.user && !guestEmail?.trim()) {
      return res.status(400).json({ message: 'Вкажіть email для оформлення замовлення' })
    }
    const catalogItemIds = items
      .filter((i: any) => i.type === 'CATALOG')
      .map((i: any) => i.catalogItemId)

    const catalogItemsData = catalogItemIds.length > 0
      ? await prisma.catalogItem.findMany({
          where: { id: { in: catalogItemIds } },
          select: { id: true, weight: true, price: true, printTime: true }
        })
      : []

    const catalogWeightMap = new Map(catalogItemsData.map(c => [c.id, c.weight]))

    // Серверна перевірка цін: ціни від клієнта не довіряємо
    const TIME_MULTIPLIERS: Record<string, number> = { PLA: 1.0, PETG: 1.25, ABS: 1.3, TPU: 2.5 }
    const priceSettings = await prisma.priceSettings.findFirst({ orderBy: { updatedAt: 'desc' } })
    const catalogById = new Map(catalogItemsData.map(c => [c.id, c]))

    if (!Array.isArray(items) || items.length === 0 ||
        items.some((i: any) => !Number.isFinite(Number(i.price)) || !(Number(i.quantity) > 0))) {
      return res.status(400).json({ message: 'Некоректні позиції замовлення' })
    }
    const itemsSum = items.reduce((s: number, i: any) => s + Number(i.price) * Number(i.quantity), 0)
    if (!Number.isFinite(Number(totalPrice)) || Math.abs(itemsSum - Number(totalPrice)) > 0.01) {
      return res.status(409).json({ message: 'Сума замовлення не збігається з позиціями' })
    }

    for (const item of items) {
      if (item.type !== 'CATALOG') continue
      const cat = catalogById.get(item.catalogItemId)
      const filament = item.filamentId
        ? await prisma.filament.findUnique({ where: { id: item.filamentId }, include: { filamentType: true } })
        : null
      if (!cat || !priceSettings || (item.filamentId && !filament)) {
        return res.status(400).json({ message: 'Некоректна позиція каталогу або не задано налаштування цін' })
      }
      const pricePerGram = filament ? (filament.pricePerGram ?? filament.filamentType.basePricePerGram) : 0
      const material = filament ? filament.filamentType.material : item.material
      const mult = TIME_MULTIPLIERS[material] || 1.0
      const timeHours = (cat.printTime * mult * (1 + priceSettings.timeMarginPercent / 100)) / 60
      const base = cat.weight * pricePerGram + timeHours * (priceSettings.pricePerHour + priceSettings.electricityPerHour)
      const expected = Math.round(base * (1 + priceSettings.markupPercent / 100) + cat.price)
      if (Math.abs(expected - Number(item.price)) > 1) {
        return res.status(409).json({ message: 'Ціна змінилася, оновіть кошик', expectedPrice: expected })
      }
    }
    const requiresDeposit = totalPrice > 200
    const depositAmount = requiresDeposit
      ? Math.round(totalPrice * 0.5)
      : totalPrice

    const orderGroup = await prisma.orderGroup.create({
      data: {
        userId: req.user?.userId || null,
        guestEmail: req.user ? null : guestEmail,
        guestPhone: guestPhone,
        status: 'PENDING',
        totalPrice,
        deliveryAddress,
        deliveryService,
        paymentMethod: 'ONLINE',
        payments: {
          create: {
            amount: depositAmount,
            type: requiresDeposit ? 'DEPOSIT' : 'FULL',
            status: 'PENDING',
            liqpayOrderId: `order_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          }
        },
        orders: {
          create: items.map((item: any) => {
            if (item.type === 'CUSTOM') {
              return {
                orderType: 'CUSTOM',
                status: 'PENDING',
                totalPrice: item.price * item.quantity,
                customDetails: {
                  create: {
                    fileUrl: `/uploads/${item.filename}`,
                    fileName: item.originalName,
                    fileFormat: item.fileFormat || 'STL',
                    quantity: item.quantity,
                    slicedFileUrl: item.slicedFileUrl || item.sliceData?.slicedFileUrl || null,
                    analysisStatus: 'DONE',
                    material: item.material,
                    infill: item.infill,
                    filaments: {
                      create: {
                        filamentId: item.filamentId,
                        role: 'MAIN',
                      }
                    },
                    estimatedWeight: item.sliceData?.filament_used_g,
                    estimatedTime: item.sliceData?.estimated_time_minutes,
                    sizeX: item.analysisFeatures?.size_x,
                    sizeY: item.analysisFeatures?.size_y,
                    sizeZ: item.analysisFeatures?.size_z,
                    aiSuggestedMaterial: item.recommendations?.material,
                    aiSuggestedInfill: item.recommendations?.infill,
                    materialCost: item.sliceData?.price?.materialCost,
                    timeCost: item.sliceData?.price?.timeCost,
                    complexityFee: item.sliceData?.price?.complexityFee,
                    markupAmount: item.sliceData?.price?.markup,
                    priceBreakdown: item.sliceData?.price?.breakdown || null,
                    materialWeightUsed: calculateStockDeduction(item.sliceData?.filament_used_g || 0, item.quantity),
                  }
                }
              }
            } else {
              return {
                orderType: 'CATALOG',
                status: 'PENDING',
                totalPrice: item.price * item.quantity,
                catalogDetails: {
                  create: {
                    items: {
                      create: {
                        catalogItemId: item.catalogItemId,
                        quantity: item.quantity,
                        itemPrice: item.price,
                        material: item.material,
                        materialWeightUsed: calculateStockDeduction(catalogWeightMap.get(item.catalogItemId) || 0, item.quantity),
                        ...(item.filamentId && {
                          filaments: {
                            create: {
                              filamentId: item.filamentId,
                              role: 'MAIN',
                            }
                          }
                        })
                      }
                    }
                  }
                }
              }
            }
          })
        }
      },
      include: {
        orders: {
          include: {
            customDetails: true,
            catalogDetails: { include: { items: true } }
          }
        },
        payments: true,
      }
    })
    const stockLines: { filamentId: string; grams: number }[] = []
    for (const item of items) {
      if (!item.filamentId) continue
      let grams = 0
      if (item.type === 'CUSTOM') {
        grams = calculateStockDeduction(item.sliceData?.filament_used_g || 0, item.quantity)
      } else if (item.type === 'CATALOG') {
        grams = calculateStockDeduction(catalogWeightMap.get(item.catalogItemId) || 0, item.quantity)
      }
      if (grams > 0) stockLines.push({ filamentId: item.filamentId, grams })
    }

    if (stockLines.length > 0) {
      try {
        await reserveStock(orderGroup.id, stockLines)
      } catch (e: any) {
        // компенсація: скасовуємо щойно створене замовлення
        try { await releaseReservation(orderGroup.id) } catch {}
        await prisma.order.updateMany({
          where: { orderGroupId: orderGroup.id },
          data: { status: 'CANCELLED', cancelReason: 'Не вдалося зарезервувати філамент' },
        })
        await prisma.orderGroup.update({ where: { id: orderGroup.id }, data: { status: 'CANCELLED' } })
        const code = e?.status === 409 ? 409 : 502
        return res.status(code).json({
          message: code === 409
            ? 'Недостатньо філаменту для цього замовлення'
            : 'Сервіс складу тимчасово недоступний, спробуйте пізніше',
        })
      }
    }
    return res.status(201).json({
      orderGroup,
      paymentInfo: {
        requiresDeposit,
        depositAmount,
        totalAmount: totalPrice,
        remainingAmount: requiresDeposit ? totalPrice - depositAmount : 0,
      }
    })
  } catch (error) {
    console.error('Помилка створення замовлення:', error)
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати замовлення поточного користувача
export const getMyOrderGroups = async (req: AuthRequest, res: Response) => {
  try {
    const orderGroups = await prisma.orderGroup.findMany({
      where: { userId: req.user!.userId },
      include: {
        orders: {
          include: {
            customDetails: {
              include: {
                filaments: {
                  include: {
                    filament: { include: { filamentType: true } }
                  }
                }
              }
            },
            catalogDetails: {
              include: { items: { include: { catalogItem: true } } }
            },
          }
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' }
    })
    return res.json(orderGroups)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Отримати всі замовлення 
export const getAllOrderGroups = async (req: AuthRequest, res: Response) => {
  try {
    const orderGroups = await prisma.orderGroup.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          }
        },
        orders: {
          include: {
            customDetails: {
              include: {
                filaments: {
                  include: {
                    filament: { include: { filamentType: true } }
                  }
                }
              }
            },
            catalogDetails: {
              include: { 
                items: { 
                  include: { 
                    catalogItem: {
                      include: {
                        slicedFiles: true 
                      }
                    } 
                  } 
                } 
              }
            },
            printer: true,
          }
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' }
    })
    return res.json(orderGroups)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}

// Оновити статус групи замовлень
export const updateOrderGroupStatus = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { status, trackingNumber, cancelReason } = req.body

    // каскадне скасування всіх позицій
    if (status === 'CANCELLED') {
      const ordersToCancel = await prisma.order.findMany({
        where: {
          orderGroupId: id,
          status: { not: 'CANCELLED' },
        },
        include: {
          customDetails: { include: { filaments: true } },
          catalogDetails: { include: { items: { include: { filaments: true } } } },
        }
      })

      for (const order of ordersToCancel) {
        if (order.customDetails?.materialWeightUsed) {
          const mainFilament = order.customDetails.filaments.find(f => f.role === 'MAIN')
          if (mainFilament) {
            await restoreFilamentStock(mainFilament.filamentId, order.customDetails.materialWeightUsed)
          }
        }
        if (order.catalogDetails) {
          for (const catItem of order.catalogDetails.items) {
            if (catItem.materialWeightUsed) {
              const mainFilament = catItem.filaments.find(f => f.role === 'MAIN')
              if (mainFilament) {
                await restoreFilamentStock(mainFilament.filamentId, catItem.materialWeightUsed)
              }
            }
          }
        }
      }

      await prisma.order.updateMany({
        where: { orderGroupId: id },
        data: {
          status: 'CANCELLED',
          cancelReason: cancelReason || 'Скасовано менеджером',
        }
      })
    }

    if (status === 'CONFIRMED') {
      await prisma.order.updateMany({
        where: {
          orderGroupId: id,
          status: 'PENDING',
        },
        data: {
          status: 'CONFIRMED',
        }
      })
    }

    const orderGroup = await prisma.orderGroup.update({
      where: { id },
      data: {
        status,
        cancelReason: cancelReason || null,
        ...(trackingNumber && { trackingNumber }),
      }
    })
    return res.json(orderGroup)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити статус замовлення
export const updateOrderStatus = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { status, printerId, operatorId, cancelReason } = req.body

    if (status === 'CANCELLED') {
      const existingOrder = await prisma.order.findUnique({
        where: { id },
        include: {
          customDetails: { include: { filaments: true } },
          catalogDetails: { include: { items: { include: { filaments: true } } } },
        }
      })

      if (existingOrder && existingOrder.status !== 'CANCELLED') {
        if (existingOrder.customDetails?.materialWeightUsed) {
          const mainFilament = existingOrder.customDetails.filaments.find(f => f.role === 'MAIN')
          if (mainFilament) {
            await restoreFilamentStock(mainFilament.filamentId, existingOrder.customDetails.materialWeightUsed)
          }
        }
        if (existingOrder.catalogDetails) {
          for (const catItem of existingOrder.catalogDetails.items) {
            if (catItem.materialWeightUsed) {
              const mainFilament = catItem.filaments.find(f => f.role === 'MAIN')
              if (mainFilament) {
                await restoreFilamentStock(mainFilament.filamentId, catItem.materialWeightUsed)
              }
            }
          }
        }
      }
    }

    const order = await prisma.order.update({
      where: { id },
      data: {
        ...(status && { status }),
        ...(printerId && { printerId }),
        ...(operatorId && { operatorId }),
        ...(cancelReason && { cancelReason }),
      }
    })
    return res.json(order)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Отримати деталі черги замовлень
export const getQueuedDetails = async (req: AuthRequest, res: Response) => {
  try {
    const queuedOrders = await prisma.order.findMany({
      where: {
        status: 'QUEUED',
      },
      include: {
        customDetails: true,
        catalogDetails: {
          include: {
            items: {
              include: {
                catalogItem: {
                  include: { 
                    slicedFiles: true 
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

    return res.json(queuedOrders)
  } catch (err: unknown) {
    const error = err as Error
    console.error('Помилка отримання черги замовлень:', error.message)
    return res.status(500).json({ message: 'Не вдалося завантажити чергу замовлень' })
  }
}
