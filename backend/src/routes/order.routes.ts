import { Router } from 'express'
import {
  createOrderGroup,
  getMyOrderGroups,
  getAllOrderGroups,
  updateOrderGroupStatus,
  updateOrderStatus,
  getQueuedDetails,
} from '../controllers/order.controller'
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.middleware'

const router = Router()

router.get('/queued-details', authenticate, authorize('OPERATOR','ADMIN'), getQueuedDetails)

// клієнт
router.post('/', optionalAuthenticate, createOrderGroup)
router.get('/my', authenticate, getMyOrderGroups)

// менеджер + адмін

router.put('/:id/status', authenticate, authorize('MANAGER', 'ADMIN'), updateOrderGroupStatus)

// оператор + менеджер + адмін
router.put('/item/:id/status', authenticate, authorize('OPERATOR', 'MANAGER', 'ADMIN'), updateOrderStatus)
router.get('/', authenticate, authorize('OPERATOR','MANAGER', 'ADMIN'), getAllOrderGroups)
export default router