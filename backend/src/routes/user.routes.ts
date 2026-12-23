import { Router } from 'express'
import { getProfile, updateProfile, getAllUsers, updateUserRole } from '../controllers/user.controller'
import { authenticate, authorize } from '../middleware/auth.middleware'

const router = Router()

router.get('/profile', authenticate, getProfile)
router.put('/profile', authenticate, updateProfile)

router.get('/', authenticate, authorize('MANAGER','ADMIN'), getAllUsers)
router.put('/:id/role', authenticate, authorize('ADMIN'), updateUserRole)

export default router