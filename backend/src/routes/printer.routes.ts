import { Router } from 'express'
import {
  getAllPrinters,
  createPrinter,
  updatePrinter,
  deletePrinter,
  startPrintJob,
  getPrinterTelemetry,
  getTransferStatus
} from '../controllers/printer.controller'
import { authenticate, authorize } from '../middleware/auth.middleware'

const router = Router()

// Адмін і Оператор можуть бачити принтери та запускати друк
router.get('/', authenticate, authorize('ADMIN', 'OPERATOR'), getAllPrinters)
router.post('/:id/print', authenticate, authorize('ADMIN', 'OPERATOR'), startPrintJob)
router.get('/:id/telemetry', authenticate, authorize('OPERATOR', 'ADMIN'), getPrinterTelemetry)
router.get('/:id/transfer-status', authenticate, authorize('OPERATOR', 'ADMIN'), getTransferStatus)
// Тільки Адмін може додавати/редагувати апаратуру
router.post('/', authenticate, authorize('ADMIN'), createPrinter)
router.put('/:id', authenticate, authorize('ADMIN'), updatePrinter)
router.delete('/:id', authenticate, authorize('ADMIN'), deletePrinter)

export default router