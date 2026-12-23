import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import cookieParser from 'cookie-parser'
import authRoutes from './routes/auth.routes'
import userRoutes from './routes/user.routes'
import modelRoutes from './routes/model.routes'
import path from 'path'
import filamentRoutes from './routes/filament.routes'
import orderRoutes from './routes/order.routes'
import catalogRoutes from './routes/catalog.routes'
import printerRoutes from './routes/printer.routes'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}))
app.use(express.json())
app.use(cookieParser())

app.use('/api/auth', authRoutes)

app.use('/api/users', userRoutes)
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Сервер працює!' })
})

app.listen(PORT, () => {
  console.log(`Сервер запущено на порту ${PORT}`)
})


app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))


app.use('/api/models', modelRoutes)
app.use('/api/filaments', filamentRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/catalog', catalogRoutes)
app.use('/api/printers', printerRoutes)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
export default app
