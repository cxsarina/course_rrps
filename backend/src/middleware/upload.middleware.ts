import multer from 'multer';
// Middleware для обробки завантаження файлів
export const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});