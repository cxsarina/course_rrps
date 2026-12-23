import { Response } from 'express'
import prisma from '../utils/prisma'
import { AuthRequest } from '../middleware/auth.middleware'
import { BambuService, PrinterTelemetry } from '../services/bambu.service'
import fs from 'fs'
import path from 'path'
import os from 'os'
import axios from 'axios'
import { PrinterWatcherService } from '../services/watcher.service'

const transferStatus: Record<string, {
  status: 'transferring' | 'success' | 'failed'
  message: string
}> = {}
// Завантажити файл з хмарного сховища на локальний тимчасовий шлях
const downloadFileFromCloud = async (url: string): Promise<string> => {
  const tempPath = path.join(os.tmpdir(), `print_${Date.now()}.3mf`)

  const response = await axios({
    url,
    method: 'GET',
    responseType: 'stream',
  })

  return new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(tempPath)
    response.data.pipe(writer)

    let error: Error | null = null
    writer.on('error', (err) => {
      error = err
      writer.close()
      reject(err)
    })

    writer.on('close', () => {
      if (!error) resolve(tempPath)
    })
  })
}

// Отримати всі принтери
export const getAllPrinters = async (req: AuthRequest, res: Response) => {
  try {
    const printers = await prisma.printer.findMany({
      orderBy: { createdAt: 'desc' }
    })
    return res.json(printers.map(({ accessCode, ...rest }) => rest))
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Створити новий принтер
export const createPrinter = async (req: AuthRequest, res: Response) => {
  try {
    const { name, model, ipAddress, accessCode, serialNumber } = req.body
    const printer = await prisma.printer.create({
      data: { name, model, ipAddress, accessCode, serialNumber }
    })
    PrinterWatcherService.refresh(printer.id)
    const { accessCode: _hidden, ...safe } = printer
    return res.status(201).json(safe)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Оновити принтер
export const updatePrinter = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { name, model, ipAddress, accessCode, serialNumber, status } = req.body
    const printer = await prisma.printer.update({
      where: { id },
      data: { name, model, ipAddress, accessCode, serialNumber, status }
    })
    PrinterWatcherService.refresh(printer.id)
    const { accessCode: _hidden, ...safe } = printer
    return res.json(safe)
  } catch {
    return res.status(500).json({ message: 'Помилка сервера' })
  }
}
// Видалити принтер
export const deletePrinter = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    await prisma.printer.delete({ where: { id } })
    PrinterWatcherService.stop(id)
    return res.json({ message: 'Принтер видалено' })
  } catch {
    return res.status(500).json({ message: 'Помилка сервера (можливо, є пов\'язані замовлення)' })
  }
}
// Отримати телеметрію принтера
export const getPrinterTelemetry = async (req: AuthRequest, res: Response) => {
  try {
    const printerId = req.params.id as string

    const printer = await prisma.printer.findUnique({ where: { id: printerId } })
    if (!printer || !printer.ipAddress || !printer.accessCode || !printer.serialNumber) {
      return res.status(400).json({ message: 'Принтер не налаштовано' })
    }

    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.flushHeaders()

    const config = {
      ip: printer.ipAddress,
      accessCode: printer.accessCode!,
      serial: printer.serialNumber!,
    }

    const disconnect = BambuService.subscribeTelemetry(
      config,
      (data: PrinterTelemetry) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`)
      },
      (err: Error) => {
        res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`)
      }
    )

    req.on('close', () => {
      disconnect()
    })

  } catch (err: unknown) {
    const error = err as Error
    return res.status(500).json({ message: error.message })
  }
}
// Запустити друк на принтері
export const startPrintJob = async (req: AuthRequest, res: Response) => {
  try {
    const printerId = req.params.id as string
    const { orderId } = req.body

    if (!orderId) {
      return res.status(400).json({ message: 'Не вказано ID замовлення для друку' })
    }

    const printer = await prisma.printer.findUnique({ where: { id: printerId } })
    if (!printer || !printer.ipAddress || !printer.accessCode || !printer.serialNumber) {
      return res.status(400).json({ message: 'Принтер не знайдено або не налаштовано мережеві дані' })
    }

    const orderItem = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customDetails: true,
        catalogDetails: {
          include: {
            items: {
              include: {
                catalogItem: { include: { slicedFiles: true } }
              }
            }
          }
        }
      }
    })

    if (!orderItem || orderItem.status !== 'QUEUED') {
      return res.status(400).json({ message: 'Замовлення не знайдено або воно не в черзі на друк' })
    }

    let cloudFileUrl: string | null = null
    let fileNameForPrinter = ''

    if (orderItem.orderType === 'CUSTOM' && orderItem.customDetails) {
      cloudFileUrl = orderItem.customDetails.slicedFileUrl
      fileNameForPrinter = orderItem.customDetails.fileName.replace('.stl', '.3mf').replace('.obj', '.3mf')
    } else if (
      orderItem.orderType === 'CATALOG' &&
      orderItem.catalogDetails &&
      orderItem.catalogDetails.items.length > 0
    ) {
      const firstItem = orderItem.catalogDetails.items[0]
      const itemMaterial = firstItem.material

      const fileRecord = firstItem.catalogItem.slicedFiles.find(
        (f: { material: string; fileUrl: string }) => f.material === itemMaterial
      )

      if (!fileRecord) {
        return res.status(400).json({
          message: `Файл для матеріалу ${itemMaterial} не знайдено в каталозі для ${firstItem.catalogItem.name}`
        })
      }
      cloudFileUrl = fileRecord.fileUrl
      fileNameForPrinter = `${firstItem.catalogItem.name}_${itemMaterial}.3mf`
    }

    if (!cloudFileUrl) {
      return res.status(400).json({ message: 'До цього замовлення ще не завантажено послайсений файл (.3mf / .gcode)' })
    }

    const config = {
      ip: printer.ipAddress,
      accessCode: printer.accessCode,
      serial: printer.serialNumber
    }

    const fileName = fileNameForPrinter.replace(/\s+/g, '_')

    const runPrintTask = async () => {
      let tempFilePath: string | null = null
      try {
        transferStatus[printer.id] = { status: 'transferring', message: 'Файл передається на принтер...' }
        tempFilePath = await downloadFileFromCloud(cloudFileUrl as string)
        await BambuService.uploadAndPrint(config, tempFilePath, fileName)
        transferStatus[printer.id] = { status: 'success', message: 'Файл передано на SD-карту. Запустіть друк на екрані принтера.' }

        await prisma.order.update({
          where: { id: orderItem.id },
          data: {
            printerId: printer.id
          }
        })
        console.log(`[ДРУК] Файл "${fileName}" передано на ${printer.name}`)
      } catch (err) {
        const error = err as Error
        transferStatus[printer.id] = { status: 'failed', message: error.message }
        console.error(`[ДРУК ФОН] Помилка:`, error.message)
      } finally {
        if (tempFilePath && fs.existsSync(tempFilePath)) {
          fs.unlinkSync(tempFilePath)
          console.log(`Тимчасовий файл видалено: ${tempFilePath}`)
        }
      }
    }

    runPrintTask()
    return res.json({
      message: `Файл "${fileName}" передається на принтер ${printer.name}. Зачекайте 10-15 секунд і перевірте чи файл з'явився на SD-карті принтера, потім запустіть друк вручну з екрану принтера.`
    })

  } catch (err: unknown) {
    const error = err as Error
    return res.status(500).json({ message: `Помилка: ${error.message}` })
  }
}
// Отримати статус передачі файлу на принтер
export const getTransferStatus = async (req: AuthRequest, res: Response) => {
  const printerId = req.params.id as string
  const status = transferStatus[printerId]
  if (!status) {
    return res.json({ status: 'idle', message: '' })
  }
  return res.json(status)
}
