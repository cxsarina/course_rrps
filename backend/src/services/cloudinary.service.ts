import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
// Функція для завантаження файлу на Cloudinary
export const uploadToCloudinary = (buffer: Buffer, originalname: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { resource_type: 'raw', public_id: originalname },
      (error, result) => {
        if (error) return reject(error);
        resolve(result?.secure_url || '');
      }
    );
    Readable.from(buffer).pipe(uploadStream);
  });
};
// Функція для видалення файлу з Cloudinary
export const deleteFromCloudinary = async (fileUrl: string): Promise<void> => {
  try {
    const urlParts = fileUrl.split('/')
    const publicId = urlParts[urlParts.length - 1]

    if (!publicId) return

    await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' })
    console.log(`Файл ${publicId} успішно видалено з хмари.`)
  } catch (error) {
    console.error('Помилка видалення з Cloudinary:', error)
  }
}