import * as mqtt from 'mqtt'
import prisma from '../utils/prisma'

interface BambuReportPayload {
  print?: {
    gcode_state?: string
    nozzle_temper?: number
    bed_temper?: number
  }
}

interface ApiMqttError {
  message: string
}

export class PrinterWatcherService {
  private static clients: Record<string, mqtt.MqttClient> = {}

  static async startMonitoring(): Promise<void> {
    console.log('Запуск служби онлайн-моніторингу принтерів...')

    try {
      const printers = await prisma.printer.findMany()

      for (const printer of printers) {
        if (!printer.ipAddress || !printer.accessCode || !printer.serialNumber) {
          console.log(`⚠️ Принтер ${printer.name} пропущено: відсутні мережеві налаштування.`)
          continue
        }

        if (this.clients[printer.id]) {
          this.clients[printer.id].end()
        }

        const options: mqtt.IClientOptions = {
          port: 8883,
          host: printer.ipAddress,
          protocol: 'mqtts',
          username: 'bblp',
          password: printer.accessCode,
          rejectUnauthorized: false,
          reconnectPeriod: 10000,
        }

        const client = mqtt.connect(options)
        this.clients[printer.id] = client

        client.on('connect', async () => {
          console.log(`Мережевий зв'язок з принтером [${printer.name}] встановлено успішно!`)

          client.subscribe(`device/${printer.serialNumber}/report`, { qos: 1 })

          await prisma.printer.update({
            where: { id: printer.id },
            data: { status: 'IDLE' }
          })
        })

        client.on('message', async (_topic, message) => {
          try {
            const payload = JSON.parse(message.toString()) as BambuReportPayload
            if (!payload.print) return

            const { gcode_state, nozzle_temper, bed_temper } = payload.print

            console.log(`[WATCHER] gcode_state від ${printer.name}:`, gcode_state)

            let dbStatus: 'IDLE' | 'PRINTING' | 'ERROR' | 'OFFLINE' | undefined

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

            await prisma.printer.update({
              where: { id: printer.id },
              data: {
                ...(dbStatus !== undefined && { status: dbStatus }),
                nozzleTemp: nozzle_temper ?? null,
                bedTemp: bed_temper ?? null
              }
            })
          } catch (parseError) {
            console.error(`Помилка обробки MQTT від ${printer.name}:`, parseError)
          }
        })

        client.on('close', async () => {
          await prisma.printer.update({
            where: { id: printer.id },
            data: { status: 'OFFLINE', nozzleTemp: null, bedTemp: null }
          })
        })

        client.on('error', (err) => {
          const mqttError = err as ApiMqttError
          console.error(`MQTT Помилка на принтері ${printer.name}:`, mqttError.message)
        })
      }
    } catch (dbError) {
      console.error('Не вдалося зчитати принтери з бази даних для моніторингу:', dbError)
    }
  }
}