import 'dotenv/config'
import express from 'express'
import filamentRoutes from './routes/filament.routes'
import internalRoutes from './routes/internal.routes'

const app = express()
const PORT = process.env.PORT || 5002

app.use(express.json())

app.get('/health', (_req, res) => res.json({ status: 'OK', service: 'inventory' }))
app.use('/api/filaments', filamentRoutes)
app.use('/internal', internalRoutes)

app.listen(PORT, () => console.log(`Inventory-сервіс слухає порт ${PORT}`))
