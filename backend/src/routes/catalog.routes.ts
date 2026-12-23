import { Router } from 'express'
import {
  getCatalogItems,
  getAllCatalogItems,
  getCatalogItem,
  createCatalogItem,
  updateCatalogItem,
  getPriceSettings,
  deleteCatalogItem,
  saveCatalogSlicedFile,
  updatePriceSettings
} from '../controllers/catalog.controller'
import { authenticate, authorize } from '../middleware/auth.middleware'
import { upload } from '../middleware/upload.middleware'
const router = Router()



// публічні
router.get('/', getCatalogItems)
router.get('/:id', getCatalogItem)
router.get('/settings/price', getPriceSettings)
router.get('/price-settings', getPriceSettings)
// тільки адмін
router.put('/price-settings', authenticate, authorize('ADMIN'), updatePriceSettings)
router.get('/admin/all', authenticate, authorize('ADMIN'), getAllCatalogItems)
router.post('/', authenticate, authorize('ADMIN'), createCatalogItem)
router.put('/:id', authenticate, authorize('ADMIN'), updateCatalogItem)
router.delete('/:id', authenticate, authorize('ADMIN'), deleteCatalogItem)
router.post('/:id/files', authenticate, authorize('ADMIN'), upload.single('file'), saveCatalogSlicedFile)


export default router