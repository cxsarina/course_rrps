import { useState, useCallback } from 'react'
import { modelApi } from '../../api/auth.api'
import ModelViewer from '../../components/ModelViewer'
import { useNavigate } from 'react-router-dom'

interface UploadedFile {
  originalName: string
  filename: string
  fileUrl: string
  format: 'STL' | 'OBJ'
  size: number
}
interface AIAnalysis {
  features: {
    size_x: number
    size_y: number
    size_z: number
    estimated_weight_pla: number
    complexity_score: number
    is_watertight: boolean
    overhang_ratio: number
    min_wall_thickness: number
  }
  issues: Array<{
    type: string
    severity: string
    message: string
  }>
  has_critical_issues: boolean
  recommendations: {
    material: string
    material_reason: string
    infill: number
    infill_reason: string
    needs_supports: boolean
    layer_height: number
    print_speed: number
  }
}
const CustomOrderPage = () => {
  const [uploading, setUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null)
  const [error, setError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const navigate = useNavigate()
  
  const handleFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!ext || !['stl', 'obj'].includes(ext)) {
      setError('Дозволені тільки файли STL та OBJ')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('Файл занадто великий. Максимум 50MB')
      return
    }

    setError('')
    setUploading(true)
    setAnalyzing(true)

    try {
      const res = await modelApi.upload(file)
      setUploadedFile(res.data.file)
      if (res.data.analysis) {
        setAnalysis(res.data.analysis)
      }
    } catch {
      setError('Помилка завантаження файлу')
    } finally {
      setUploading(false)
      setAnalyzing(false)
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }, [])

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => setIsDragging(false)

  const handleRemove = async () => {
    if (!uploadedFile) return
    try {
      await modelApi.delete(uploadedFile.filename)
      setUploadedFile(null)
    } catch {
      console.error('Помилка видалення файлу')
    }
  }
  const handleContinue = () => {
    sessionStorage.setItem('customOrder', JSON.stringify({
      file: uploadedFile,
      analysis,
    }))
    navigate('/custom-order/settings')
  }
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Замовити друк моделі</h1>
        <p className="text-gray-500 mb-8">Завантажте свій STL або OBJ файл для друку</p>

        {!uploadedFile ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`border-2 border-dashed rounded-2xl p-16 text-center transition-colors ${isDragging
                ? 'border-purple-500 bg-blue-50'
                : 'border-gray-300 bg-white hover:border-purple-400'
              }`}
          >
            <div className="text-6xl mb-4">📦</div>
            <h2 className="text-xl font-semibold text-gray-700 mb-2">
              Перетягніть файл сюди
            </h2>
            <p className="text-gray-500 mb-6">або</p>

            <label className="cursor-pointer bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 font-medium">
              Обрати файл
              <input
                type="file"
                accept=".stl,.obj"
                onChange={handleFileInput}
                className="hidden"
              />
            </label>

            <p className="text-sm text-gray-400 mt-4">
              Підтримувані формати: STL, OBJ • Максимум 50MB
            </p>

            {error && (
              <p className="text-red-500 mt-4 text-sm">{error}</p>
            )}

            {uploading && (
              <div className="mt-6">
                <div className="w-48 h-2 bg-gray-200 rounded-full mx-auto overflow-hidden">
                  <div className="h-full bg-purple-600 rounded-full animate-pulse w-3/4" />
                </div>
                <p className="text-gray-500 text-sm mt-2">Завантаження...</p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-800">
                  {uploadedFile.originalName}
                </h2>
                <div className="flex gap-4 mt-1">
                  <span className="text-sm text-gray-500">
                    Формат: <span className="font-medium text-purple-600">{uploadedFile.format}</span>
                  </span>
                  <span className="text-sm text-gray-500">
                    Розмір: <span className="font-medium">{formatSize(uploadedFile.size)}</span>
                  </span>
                </div>
              </div>
              <button
                onClick={handleRemove}
                className="text-red-500 hover:text-red-700 text-sm font-medium"
              >
                Видалити файл
              </button>
            </div>
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-500 mb-3">Попередній перегляд</h3>
              <ModelViewer
                fileUrl={`http://localhost:5000${uploadedFile.fileUrl}`}
                format={uploadedFile.format}
              />
              <p className="text-xs text-gray-400 mt-2 text-center">
                Затисніть та перетягніть для обертання • Прокрутіть для масштабування
              </p>
            </div>
            {/* AI Аналіз */}
            {analyzing && (
              <div className="mb-6 p-4 bg-purple-50 rounded-xl text-center">
                <div className="animate-spin text-2xl mb-2">⚙️</div>
                <p className="text-purple-600 font-medium">AI аналізує модель...</p>
              </div>
            )}
            {analysis && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-500 mb-3">AI Аналіз</h3>
                {/* Розміри та параметри */}
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-xs text-gray-500 mb-1">Розміри (мм)</p>
                    <p className="font-bold text-gray-800">
                      {analysis.features.size_x.toFixed(0)}×
                      {analysis.features.size_y.toFixed(0)}×
                      {analysis.features.size_z.toFixed(0)}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-xs text-gray-500 mb-1">Вага PLA (100% заповнення)</p>
                    <p className="font-bold text-gray-800">
                      ~{analysis.features.estimated_weight_pla.toFixed(0)}г
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-xs text-gray-500 mb-1">Складність</p>
                    <p className="font-bold text-gray-800">
                      {(analysis.features.complexity_score * 100).toFixed(0)}%
                    </p>
                  </div>
                </div>

                {/* Проблеми */}
                {analysis.issues.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">⚠️ Виявлені проблеми:</h4>
                    <div className="flex flex-col gap-2">
                      {analysis.issues.map((issue, i) => (
                        <div
                          key={i}
                          className={`px-4 py-3 rounded-lg text-sm ${issue.severity === 'critical'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                            }`}
                        >
                          {issue.severity === 'critical' ? '🔴' : '🟡'} {issue.message}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!analysis.issues.length && (
                  <div className="mb-4 px-4 py-3 bg-green-50 text-green-700 rounded-lg text-sm border border-green-200">
                    ✅ Проблем не виявлено — модель готова до друку!
                  </div>
                )}

                {/* Рекомендації */}
                <div className="bg-purple-50 rounded-xl p-4">
                  <h4 className="text-sm font-medium text-purple-800 mb-3">Рекомендації AI:</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-purple-600 mb-1">Матеріал</p>
                      <p className="font-bold text-purple-800">{analysis.recommendations.material}</p>
                      <p className="text-xs text-purple-600 mt-1">{analysis.recommendations.material_reason}</p>
                    </div>
                    <div>
                      <p className="text-xs text-purple-600 mb-1">Заповнення</p>
                      <p className="font-bold text-purple-800">{analysis.recommendations.infill}%</p>
                      <p className="text-xs text-purple-600 mt-1">{analysis.recommendations.infill_reason}</p>
                    </div>
                    <div>
                      <p className="text-xs text-purple-600 mb-1">Підтримки</p>
                      <p className="font-bold text-purple-800">
                        {analysis.recommendations.needs_supports ? 'Потрібні' : 'Не потрібні'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-purple-600 mb-1">Швидкість друку</p>
                      <p className="font-bold text-purple-800">{analysis.recommendations.print_speed} мм/с</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Попередження про критичні проблеми */}
            {analysis?.has_critical_issues && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-red-700 text-sm font-medium">
                   Замовлення неможливе через критичні проблеми геометрії.
                </p>
                <p className="text-red-600 text-xs mt-1">
                  Виправте модель у редакторі (наприклад Meshmixer, Blender — Fill Holes) та завантажте знову.
                </p>
              </div>
            )}

            {/* Кнопка продовження */}
            <button
              onClick={handleContinue}
              disabled={!analysis || analysis.has_critical_issues}
              className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {analysis?.has_critical_issues
                ? '⚠️ Неможливо замовити — критичні проблеми моделі'
                : 'Продовжити → Налаштувати параметри друку'
              }
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default CustomOrderPage