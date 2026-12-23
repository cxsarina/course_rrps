import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { createProxyMiddleware } from 'http-proxy-middleware'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000
const CORE = process.env.CORE_URL || 'http://localhost:5001'
const INVENTORY = process.env.INVENTORY_URL || 'http://localhost:5002'
const PRINTING = process.env.PRINTING_URL || 'http://localhost:5003'

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}))

app.get('/health', (_req, res) => res.json({ status: 'OK', service: 'gateway' }))

// express.json() тут НЕ підключаємо: тіло запиту має дійти до сервісу цілим
const proxy = (pathFilter: string, target: string) =>
  app.use(createProxyMiddleware({ pathFilter, target, changeOrigin: true }))

// Специфічні префікси мають іти ПЕРЕД загальним /api
proxy('/api/filaments', INVENTORY)
proxy('/api/printers', PRINTING)
proxy('/uploads', CORE)
proxy('/api', CORE)

app.listen(PORT, () => console.log(`Gateway слухає порт ${PORT}`))
