import axios from 'axios'
import FormData from 'form-data'
import fs from 'fs'

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000'

// Функція для аналізу моделі за допомогою AI сервісу
export const analyzeModel = async (filePath: string) => {
  try {
    const formData = new FormData()
    formData.append('file', fs.createReadStream(filePath))

    const response = await axios.post(`${AI_SERVICE_URL}/analyze`, formData, {
      headers: formData.getHeaders(),
      timeout: 60000 
    })

    return response.data
  } catch (error) {
    console.error('Помилка AI сервісу:', error)
    throw new Error('AI сервіс недоступний')
  }
}