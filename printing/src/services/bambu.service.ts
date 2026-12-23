import * as mqtt from 'mqtt'
import * as ftp from 'basic-ftp'
import fs from 'fs'

interface PrinterConfig {
  ip: string
  accessCode: string
  serial: string
}

export interface PrinterTelemetry {
  nozzleTemp: number | null
  nozzleTempTarget: number | null
  bedTemp: number | null
  bedTempTarget: number | null
  progress: number | null
  remainingMinutes: number | null
  currentLayer: number | null
  totalLayers: number | null
  status: string | null
  fileName: string | null
}

export class BambuService {

  static async uploadAndPrint(
    config: PrinterConfig,
    localFilePath: string,
    fileName: string
  ): Promise<void> {
    const client = new ftp.Client()

    try {
      console.log(`[1/2] Підключення до принтера ${config.ip} (FTPS)...`)
      await client.access({
        host: config.ip,
        port: 990,
        user: 'bblp',
        password: config.accessCode,
        secure: 'implicit',
        secureOptions: { rejectUnauthorized: false }
      })

      if (!fs.existsSync(localFilePath)) {
        throw new Error(`Файл ${localFilePath} не знайдено на сервері!`)
      }

      console.log(`[2/2] 💾 Завантаження ${fileName} на SD-карту...`)
      await client.uploadFrom(localFilePath, fileName)
      console.log(`✅ Файл "${fileName}" успішно завантажено на SD-карту!`)

      client.close()
      console.log("FTP з'єднання закрито.")

    } catch (err) {
      const error = err as Error
      console.error('Помилка роботи з принтером:', error.message)
      client.close()
      throw new Error(`Не вдалося завантажити файл: ${error.message}`)
    }
  }

  static subscribeTelemetry(
    config: PrinterConfig,
    onData: (data: PrinterTelemetry) => void,
    onError: (err: Error) => void
  ): () => void {
    const options: mqtt.IClientOptions = {
      port: 8883,
      host: config.ip,
      protocol: 'mqtts',
      username: 'bblp',
      password: config.accessCode,
      rejectUnauthorized: false,
      clientId: `fabbly_monitor_${Math.random().toString(16).slice(2)}`,
      reconnectPeriod: 3000,
    }

    const mqttClient = mqtt.connect(options)
    const reportTopic = `device/${config.serial}/report`

    mqttClient.on('connect', () => {
      console.log(`[MQTT] Підключено до ${config.ip}, підписка на ${reportTopic}`)
      mqttClient.subscribe(reportTopic, { qos: 1 })
    })

    mqttClient.on('message', (_topic, message) => {
      try {
        const raw = JSON.parse(message.toString())
        const print = raw?.print
        if (!print) return

        const telemetry: PrinterTelemetry = {
          nozzleTemp: print.nozzle_temper ?? null,
          nozzleTempTarget: print.nozzle_target_temper ?? null,
          bedTemp: print.bed_temper ?? null,
          bedTempTarget: print.bed_target_temper ?? null,
          progress: print.mc_percent ?? null,
          remainingMinutes: print.mc_remaining_time ?? null,
          currentLayer: print.layer_num ?? null,
          totalLayers: print.total_layer_num ?? null,
          status: print.gcode_state ?? null,
          fileName: print.subtask_name ?? null,
        }

        onData(telemetry)
      } catch {
      }
    })

    mqttClient.on('error', onError)

    return () => {
      console.log(`[MQTT] Відключення від ${config.ip}`)
      mqttClient.end(true)
    }
  }
}