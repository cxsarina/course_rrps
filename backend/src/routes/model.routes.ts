import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { upload } from '../utils/upload'
import { uploadModel, deleteModel, sliceModel } from '../controllers/model.controller'


const router = Router()

router.post('/upload', authenticate, upload.single('model'), uploadModel)

router.delete('/:filename', authenticate, deleteModel)

router.post('/slice', authenticate, sliceModel)
export default router