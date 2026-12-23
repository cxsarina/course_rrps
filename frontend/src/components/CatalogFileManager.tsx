import { useState, useRef } from 'react'
import { catalogApi } from '../api/auth.api'

interface SlicedFile {
  id: string
  material: string
  fileUrl: string
}

interface ApiError {
  response?: {
    data?: {
      message?: string
    }
  }
}

interface CatalogFileManagerProps {
  catalogItemId: string
  availableMaterials: string[]
  existingFiles?: SlicedFile[]
  onUpdateSuccess: () => void 
}

const CatalogFileManager = ({ catalogItemId, availableMaterials, existingFiles = [], onUpdateSuccess }: CatalogFileManagerProps) => {
  const [selectedMaterial, setSelectedMaterial] = useState<string>('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('')
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      if (!file.name.toLowerCase().endsWith('.3mf') && !file.name.toLowerCase().endsWith('.gcode')) {
        setError('Дозволено лише файли форматів .3mf або .gcode')
        setSelectedFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        return
      }
      setSelectedFile(file)
    }
  }

  const handleUpload = async () => {
    setError('')
    setSuccess('')

    if (!selectedMaterial) return setError('Оберіть матеріал для цього файлу')
    if (!selectedFile) return setError('Оберіть файл для завантаження')

    setUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('material', selectedMaterial)

      await catalogApi.addSlicedFile(catalogItemId, formData)

      setSuccess(`Файл для ${selectedMaterial} успішно завантажено!`)
      setSelectedFile(null)
      setSelectedMaterial('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      
      onUpdateSuccess() 
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: unknown) {
      const apiError = err as ApiError
      setError(apiError.response?.data?.message || 'Помилка під час завантаження файлу')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-purple-100 p-6 mt-6">
      <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
        <span></span> G-Code файли для друку
      </h3>

      {error && <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-4 text-sm font-medium">{error} </div>}
      {success && <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-4 text-sm font-medium">{success} </div>}

      <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-sm text-gray-600 font-medium mb-1">Матеріал</label>
            <select
              value={selectedMaterial}
              onChange={e => setSelectedMaterial(e.target.value)}
              disabled={uploading}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-white"
            >
              <option value="">-- Оберіть матеріал --</option>
              {availableMaterials.map(mat => (
                <option key={mat} value={mat}>{mat}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-600 font-medium mb-1">Файл (.3mf)</label>
            <input
              type="file"
              accept=".3mf,.gcode"
              ref={fileInputRef}
              onChange={handleFileSelect}
              disabled={uploading}
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 cursor-pointer"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            onClick={handleUpload}
            disabled={uploading || !selectedFile || !selectedMaterial}
            className="bg-purple-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {uploading ? (
              <>
                <span className="animate-spin text-xl leading-none">⚙️</span> Завантаження на сервер...
              </>
            ) : (
              'Завантажити файл'
            )}
          </button>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3">Завантажені файли:</h4>
        {existingFiles.length === 0 ? (
          <p className="text-sm text-gray-400 italic">Жодного файлу ще не завантажено.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {existingFiles.map(file => (
              <div key={file.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3">
                <div className="flex items-center gap-3">
                  <span className="bg-purple-100 text-purple-700 font-bold px-2.5 py-1 rounded-md text-xs">
                    {file.material}
                  </span>
                  <span className="text-sm text-gray-600">Файл доступний у хмарі</span>
                </div>
                <a
                  href={file.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-purple-600 hover:underline font-medium"
                >
                  Завантажити
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default CatalogFileManager