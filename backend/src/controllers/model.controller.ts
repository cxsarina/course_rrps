import { Response } from 'express'
import path from 'path'
import fs from 'fs'
import { AuthRequest } from '../middleware/auth.middleware'
import { analyzeModel } from '../services/ai.service'
import { calculatePrice } from '../services/price.service'
import prisma from '../utils/prisma'
import { uploadToCloudinary } from '../services/cloudinary.service'

// Ім'я файлу має бути простим ім'ям у каталозі uploads: без підкаталогів і «..»
const UPLOADS_DIR = path.join(process.cwd(), 'uploads')
const resolveUpload = (name: unknown): string | null => {
  if (typeof name !== 'string' || name.length === 0) return null
  if (path.basename(name) !== name || name === '.' || name === '..') return null
  return path.join(UPLOADS_DIR, name)
}


interface AISliceResponse {
  filament_used_g: number
  estimated_time_minutes: number
  has_supports: boolean
  layer_count: number
  source: string
  gcode_file_path?: string | null
}
// Завантаження моделі
export const uploadModel = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Файл не завантажено' })
    }

    const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '')
    const fileUrl = `/uploads/${req.file.filename}`
    const filePath = path.join(process.cwd(), 'uploads', req.file.filename)

    let aiResult = null
    try {
      aiResult = await analyzeModel(filePath)
    } catch {
      console.warn('AI аналіз недоступний — продовжуємо без нього')
    }

    return res.status(201).json({
      message: 'Файл успішно завантажено',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        fileUrl,
        format: ext.toUpperCase(),
        size: req.file.size,
      },
      analysis: aiResult
    })
  } catch {
    return res.status(500).json({ message: 'Помилка завантаження файлу' })
  }
}

// Видалення моделі
export const deleteModel = async (req: AuthRequest, res: Response) => {
  try {
    const filename = req.params.filename as string
    const filePath = resolveUpload(filename)
    if (!filePath) {
      return res.status(400).json({ message: 'Некоректне ім’я файлу' })
    }

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }

    return res.json({ message: 'Файл видалено' })
  } catch {
    return res.status(500).json({ message: 'Помилка видалення файлу' })
  }
}
// Слайсинг моделі
export const sliceModel = async (req: AuthRequest, res: Response) => {
  console.log('Slice params:', req.body) 
  try {
    const { filename, material, infill, supports, layerHeight, filamentId, complexityScore, quantity } = req.body
    const filePath = resolveUpload(filename)
    if (!filePath) {
      return res.status(400).json({ message: 'Некоректне ім’я файлу' })
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Файл не знайдено' })
    }

    const FormData = require('form-data')
    const axios = require('axios')
    const AI = process.env.AI_SERVICE_URL || 'http://localhost:8000'

    const formData = new FormData()
    formData.append('file', fs.createReadStream(filePath))
    formData.append('material', material || 'PLA')
    formData.append('infill', String(infill || 20))
    formData.append('supports', String(supports || false))
    formData.append('layer_height', layerHeight || '0.20')

    // Слайсинг — асинхронна задача: створюємо її й опитуємо стан
    const created = await axios.post(`${AI}/jobs/slice`, formData, {
      headers: formData.getHeaders(),
      timeout: 30000,
    })
    const jobId = created.data.jobId as string

    const deadline = Date.now() + 300000
    let job: any
    while (true) {
      job = (await axios.get(`${AI}/jobs/${jobId}`, { timeout: 10000 })).data
      if (job.status === 'done' || job.status === 'failed') break
      if (Date.now() > deadline) {
        return res.status(504).json({ message: 'Слайсинг триває занадто довго' })
      }
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    if (job.status === 'failed') throw new Error(job.error || 'Слайсинг не вдався')

    const sliceData = job.result as AISliceResponse & { has_artifact?: boolean }
    let slicedFileUrl: string | null = null

    // G-code забираємо по HTTP, а не з локального диска AI-сервісу
    if (sliceData.has_artifact) {
      try {
        const art = await axios.get(`${AI}/artifacts/${jobId}`, {
          responseType: 'arraybuffer',
          timeout: 60000,
        })
        const fileBuffer = Buffer.from(art.data)
        const fileSizeInMB = fileBuffer.length / (1024 * 1024)

        if (fileSizeInMB < 9) {
          const sanitizedName = filename.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 15)
          slicedFileUrl = await uploadToCloudinary(fileBuffer, `custom_${sanitizedName}_${Date.now()}`)
        } else {
          const gcodeDir = path.join(process.cwd(), 'uploads', 'gcode')
          if (!fs.existsSync(gcodeDir)) fs.mkdirSync(gcodeDir, { recursive: true })
          const newName = `gcode_${Date.now()}.gcode`
          fs.writeFileSync(path.join(gcodeDir, newName), fileBuffer)
          slicedFileUrl = `/uploads/gcode/${newName}`
        }
      } catch (err) {
        console.error('Помилка обробки файлу:', err)
      } finally {
        axios.delete(`${AI}/artifacts/${jobId}`).catch(() => {})
      }
    }

    let pricePerGram = 0
    if (filamentId) {
      const filament = await prisma.filament.findUnique({
        where: { id: filamentId },
        include: { filamentType: true }
      })
      if (filament) {
        pricePerGram = filament.pricePerGram ?? filament.filamentType.basePricePerGram
      }
    }

    const priceResult = await calculatePrice({
      filamentUsedG: sliceData.filament_used_g,
      estimatedTimeMinutes: sliceData.estimated_time_minutes,
      complexityScore: complexityScore || 0.3,
      pricePerGram,
      quantity: quantity || 1,
    })

    if (priceResult) {
      console.log('\n========== РОЗРАХУНОК ВАРТОСТІ ==========')
      console.log(`Модель: ${filename}`)
      console.log(`Матеріал: ${material} | Infill: ${infill}% | К-сть: ${quantity}`)
      console.log(`-----------------------------------------`)
      console.log(`Вага plastic: ${sliceData.filament_used_g}г`)
      console.log(`Ціна за грам: ${pricePerGram} грн/г`)
      console.log(`Час друку: ${sliceData.estimated_time_minutes} хв (${(sliceData.estimated_time_minutes/60).toFixed(1)} god)`)
      console.log(`Складність: ${((complexityScore || 0.3) * 100).toFixed(0)}%`)
      console.log(`-----------------------------------------`)
      console.log(`Вартість матеріалу: ${priceResult.materialCost} грн`)
      console.log(`Вартість часу: ${priceResult.timeCost} грн`)
      console.log(`Надбавка за складність: ${priceResult.complexityFee} грн`)
      console.log(`Сума без прибутку: ${priceResult.subtotal} грн`)
      console.log(`Прибуток (${priceResult.breakdown.markupPercent}%): ${priceResult.markup} грн`)
      console.log(`=========================================`)
      console.log(`РАЗОМ: ${priceResult.totalWithQuantity} грн`)
      console.log('=========================================\n')
    }

    return res.json({
      filament_used_g: sliceData.filament_used_g,
      estimated_time_minutes: sliceData.estimated_time_minutes,
      has_supports: sliceData.has_supports,
      layer_count: sliceData.layer_count,
      source: sliceData.source,
      slicedFileUrl,
      price: priceResult
    })
  } catch (error) {
    console.error('Помилка слайсингу:', error)
    return res.status(500).json({ message: 'Помилка слайсингу' })
  }
}

