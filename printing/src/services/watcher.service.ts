import * as mqtt from 'mqtt'
import prisma from '../utils/prisma'

interface BambuReportPayload {
  print?: {
    gcode_state?: string
    nozzle_temper?: number
    bed_temper?: number
  }
}

type PrinterRow = {
  id: string
  name: string
  ipAddress: string | null
  accessCode: string | null
  serialNumber: string | null
}

export class PrinterWatcherService {
  private static clients: Record<string, mqtt.MqttClient> = {}

  // Старт сервісу: підключаємо всі принтери з БД
  static async startMonitoring(): Promise<void> {
    console.log('Запуск служби онлайн-моніторингу принтерів...')
    try {
      const printers = await prisma.printer.findMany()
      for (const printer of printers) this.connect(printer)
    } catch (dbError) {
      console.error('Не вдалося зчитати принтери з бази даних для моніторингу:', dbError)
    }
  }

  // Перепідключити один принтер після створення або зміни налаштувань
  static async refresh(printerId: string): Promise<void> {
    try {
      const printer = await prisma.printer.findUnique({ where: { id: printerId } })
      if (!printer) return this.stop(printerId)
      this.connect(printer)
    } catch (e) {
      console.error('[WATCHER] Не вдалося оновити підключення принтера:', e)
    }
  }

  // Зупинити моніторинг принтера (після видалення)
  static stop(printerId: string): void {
    const client = this.clients[printerId]
    if (!client) return
    client.removeAllListeners('close')
    client.end(true)
    delete this.clients[printerId]
    console.log(`[WATCHER] Моніторинг принтера ${printerId} зупинено`)
  }

  private static async safeUpdate(id: string, data: Record<string, unknown>): Promise<void> {
    try {
      await prisma.printer.update({ where: { id }, data: data as any })
    } catch {
      // принтер міг бути видалений, це не помилка
    }
  }

  private static connect(printer: PrinterRow): void {
    if (!printer.ipAddress || !printer.accessCode || !printer.serialNumber) {
      console.log(`⚠️ Принтер ${printer.name} пропущено: відсутні мережеві налаштування.`)
      return
    }

    this.stop(printer.id)
    console.log(`[WATCHER] Підключення до принтера ${printer.name} (${printer.ipAddress})...`)

    const client = mqtt.connect({
      port: 8883,
      host: printer.ipAddress,
      protocol: 'mqtts',
      username: 'bblp',
      password: printer.accessCode,
      rejectUnauthorized: false,
      reconnectPeriod: 10000,
    })
    this.clients[printer.id] = client

    client.on('connect', async () => {
      console.log(`Мережевий зв'язок з принтером [${printer.name}] встановлено успішно!`)
      client.subscribe(`device/${printer.serialNumber}/report`, { qos: 1 })
      await this.safeUpdate(printer.id, { status: 'IDLE' })
    })

    client.on('message', async (_topic, message) => {
      try {
        const payload = JSON.parse(message.toString()) as BambuReportPayload
        if (!payload.print) return

        const { gcode_state, nozzle_temper, bed_temper } = payload.print
        console.log(`[WATCHER] gcode_state від ${printer.name}:`, gcode_state)

        let dbStatus: 'IDLE' | 'PRINTING' | 'ERROR' | undefined
        if (
          gcode_state === 'RUNNING' ||
          gcode_state === 'PREPARE' ||
          gcode_state === 'PAUSE' ||
          gcode_state === 'SLICING'
        ) {
          dbStatus = 'PRINTING'
        } else if (gcode_state === 'FAILED') {
          dbStatus = 'ERROR'
        } else if (gcode_state === 'IDLE' || gcode_state === 'FINISH') {
          dbStatus = 'IDLE'
        }

        await this.safeUpdate(printer.id, {
          ...(dbStatus !== undefined && { status: dbStatus }),
          nozzleTemp: nozzle_temper ?? null,
          bedTemp: bed_temper ?? null,
        })

        // Друк справді почався: позначаємо замовлення, файл якого передано на цей принтер
        if (gcode_state === 'RUNNING') {
          await prisma.order.updateMany({
            where: { printerId: printer.id, status: 'QUEUED' },
            data: { status: 'PRINTING' },
          })
        }
      } catch (parseError) {
        console.error(`Помилка обробки MQTT від ${printer.name}:`, parseError)
      }
    })

    client.on('close', async () => {
      await this.safeUpdate(printer.id, { status: 'OFFLINE', nozzleTemp: null, bedTemp: null })
    })

    client.on('error', (err) => {
      console.error(`MQTT Помилка на принтері ${printer.name}:`, err.message)
    })
  }
}
