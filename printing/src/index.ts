import 'dotenv/config'
import express from 'express'
import printerRoutes from './routes/printer.routes'
import { PrinterWatcherService } from './services/watcher.service'

const app = express()
const PORT = process.env.PORT || 5003

app.use(express.json())

app.get('/health', (_req, res) => res.json({ status: 'OK', service: 'printing' }))
app.use('/api/printers', printerRoutes)

app.listen(PORT, () => {
  console.log(`Printing-сервіс слухає порт ${PORT}`)
  PrinterWatcherService.startMonitoring()
})
