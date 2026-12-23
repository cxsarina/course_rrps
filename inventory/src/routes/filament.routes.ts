import { Router } from 'express'
import {
  getFilamentTypes,
  getFilaments,
  createFilamentType,
  createFilament,
  updateFilamentType,
  updateFilament,
  deleteFilament,
  getAvailableFilaments,
  adjustFilamentWeight
} from '../controllers/filament.controller'
import { authenticate, authorize } from '../middleware/auth.middleware'

const router = Router()


router.get('/', authenticate, authorize('OPERATOR', 'ADMIN'), getFilaments)
router.get('/types', getFilamentTypes)
router.put('/:id/adjust-weight', authenticate, authorize('OPERATOR', 'ADMIN'), adjustFilamentWeight)
router.post('/types', authenticate, authorize('ADMIN'), createFilamentType)
router.put('/types/:id', authenticate, authorize('ADMIN'), updateFilamentType)
router.post('/', authenticate, authorize('ADMIN'), createFilament)
router.put('/:id', authenticate, authorize('OPERATOR', 'ADMIN'), updateFilament)
router.delete('/:id', authenticate, authorize('ADMIN'), deleteFilament)
router.get('/available', getAvailableFilaments)

export default router