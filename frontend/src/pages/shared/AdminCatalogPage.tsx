import { useEffect, useState } from 'react'
import { catalogApi } from '../../api/auth.api'
import CatalogFileManager from '../../components/CatalogFileManager' 

interface SlicedFile {
  id: string
  material: string
  fileUrl: string
}

interface CatalogItem {
  id: string
  name: string
  description: string
  imageUrls: string[]
  price: number
  availableMaterials: string[]
  infill: number
  weight: number
  printTime: number
  isActive: boolean
  slicedFiles?: SlicedFile[] // ДОДАНО ПОЛЕ З БЕКЕНДУ
}

const MATERIALS = ['PLA', 'PETG', 'ABS', 'TPU']

const AdminCatalogPage = () => {
  const [items, setItems] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState<CatalogItem | null>(null)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    description: '',
    imageUrls: '',
    price: 0,
    availableMaterials: ['PLA'] as string[],
    infill: 20,
    weight: 0,
    printTime: 0,
  })

  const fetchItems = async () => {
    try {
      const res = await catalogApi.getAllAdmin()
      setItems(res.data)
      return res.data // Повертаємо дані для оновлення editItem
    } catch {
      console.error('Помилка завантаження')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchItems() }, [])

  const handleFileUploadSuccess = async () => {
    const updatedItems = await fetchItems()
    if (updatedItems && editItem) {
      const refreshedItem = updatedItems.find((i: CatalogItem) => i.id === editItem.id)
      if (refreshedItem) setEditItem(refreshedItem)
    }
  }

  const handleEdit = (item: CatalogItem) => {
    setEditItem(item)
    setForm({
      name: item.name,
      description: item.description,
      imageUrls: item.imageUrls.join(', '),
      price: item.price,
      availableMaterials: item.availableMaterials,
      infill: item.infill,
      weight: item.weight,
      printTime: item.printTime,
    })
    setShowForm(true)
  }

  const handleSubmit = async () => {
    const data = {
      ...form,
      imageUrls: form.imageUrls ? form.imageUrls.split(',').map(s => s.trim()).filter(Boolean) : [],
    }

    try {
      if (editItem) {
        await catalogApi.update(editItem.id, data)
        setSuccess('Товар оновлено!')
      } else {
        await catalogApi.create(data)
        setSuccess('Товар додано!')
      }
      setTimeout(() => setSuccess(''), 3000)
      setShowForm(false)
      setEditItem(null)
      setForm({ name: '', description: '', imageUrls: '', price: 0, availableMaterials: ['PLA'], infill: 20, weight: 0, printTime: 0 })
      fetchItems()
    } catch {
      console.error('Помилка збереження')
    }
  }

  const handleToggleActive = async (item: CatalogItem) => {
    try {
      await catalogApi.update(item.id, { isActive: !item.isActive })
      fetchItems()
    } catch {
      console.error('Помилка')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Видалити товар?')) return
    setError('')
    try {
      await catalogApi.delete(id)
      setSuccess('Товар видалено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchItems()
    } catch (err: unknown) {
        const apiError = err as { response?: { data?: { message?: string } } }
        const errorMessage = apiError.response?.data?.message || 'Помилка сервера'
        setError(errorMessage)
        setTimeout(() => setError(''), 6000)
      }
  }

  const toggleMaterial = (mat: string) => {
    setForm(prev => ({
      ...prev,
      availableMaterials: prev.availableMaterials.includes(mat)
        ? prev.availableMaterials.filter(m => m !== mat)
        : [...prev.availableMaterials, mat]
    }))
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Управління каталогом
            <span className="ml-3 text-lg font-normal text-gray-500">({items.length})</span>
          </h1>
          <button
            onClick={() => { setShowForm(!showForm); setEditItem(null); setForm({ name: '', description: '', imageUrls: '', price: 0, availableMaterials: ['PLA'], infill: 20, weight: 0, printTime: 0 }) }}
            className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
          >
            + Додати товар
          </button>
        </div>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">{success} ✓</div>
        )}
        {error && (
          <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-6 border border-red-100">{error} ❌</div>
        )}
        {/* Форма */}
        {showForm && (
          <div className="mb-6">
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">
                {editItem ? 'Редагувати товар' : 'Новий товар'}
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Назва</label>
                  <input
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-1">
                    Коригування ціни (грн) <span className="text-gray-400">— +/- до автоматичного розрахунку</span>
                  </label>
                  <input
                    type="number"
                    value={form.price}
                    onChange={e => setForm({ ...form, price: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm text-gray-500 mb-1">Опис</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    rows={3}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm text-gray-500 mb-1">
                    Посилання на фото (через кому)
                  </label>
                  <input
                    value={form.imageUrls}
                    onChange={e => setForm({ ...form, imageUrls: e.target.value })}
                    placeholder="https://..., https://..."
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-2">Доступні матеріали</label>
                  <div className="flex gap-2 flex-wrap">
                    {MATERIALS.map(mat => (
                      <button
                        key={mat}
                        onClick={() => toggleMaterial(mat)}
                        className={`px-3 py-1 rounded-lg text-sm font-medium border transition-all ${
                          form.availableMaterials.includes(mat)
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'border-gray-300 text-gray-600 hover:border-purple-400'
                        }`}
                      >
                        {mat}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Заповнення (%)</label>
                  <input
                    type="number"
                    value={form.infill}
                    onChange={e => setForm({ ...form, infill: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Вага (г)</label>
                  <input
                    type="number"
                    value={form.weight}
                    onChange={e => setForm({ ...form, weight: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Час друку (хв)</label>
                  <input
                    type="number"
                    value={form.printTime}
                    onChange={e => setForm({ ...form, printTime: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSubmit}
                  className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700"
                >
                  {editItem ? 'Зберегти зміни' : 'Створити товар'}
                </button>
                <button
                  onClick={() => { setShowForm(false); setEditItem(null) }}
                  className="border border-gray-300 px-6 py-2 rounded-lg hover:bg-gray-50"
                >
                  Закрити
                </button>
              </div>
            </div>

            {editItem ? (
              <CatalogFileManager 
                catalogItemId={editItem.id}
                availableMaterials={editItem.availableMaterials}
                existingFiles={editItem.slicedFiles || []}
                onUpdateSuccess={handleFileUploadSuccess}
              />
            ) : (
              <div className="bg-purple-50 border border-purple-100 rounded-2xl p-4 mt-6 text-sm text-purple-700 flex items-center gap-3">
                <span className="text-xl">ℹ️</span>
                Щоб завантажити .3mf файли для цього товару, спочатку натисніть "Створити товар", а потім відкрийте його для редагування.
              </div>
            )}
          </div>
        )}

        {/* Список товарів */}
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center text-gray-400">
            <p className="text-4xl mb-4">🖨️</p>
            <p>Каталог порожній. Додайте перший товар!</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Товар</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Матеріали / Файли</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Вага / Час</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Ціна</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Статус</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map(item => (
                  <tr key={item.id} className={`hover:bg-gray-50 ${!item.isActive ? 'opacity-50' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                          {item.imageUrls[0] ? (
                            <img src={item.imageUrls[0]} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">🖨️</div>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-800">{item.name}</p>
                          <p className="text-xs text-gray-400 truncate max-w-48">{item.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-1 flex-wrap mb-1">
                        {item.availableMaterials.map(m => (
                          <span key={m} className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
                            {m}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] text-gray-500 font-medium">
                        Файлів: {item.slicedFiles?.length || 0} / {item.availableMaterials.length}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      <p>~{item.weight}г</p>
                      <p className="text-xs text-gray-400">
                        {Math.floor(item.printTime / 60)}г {item.printTime % 60}хв
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-bold text-purple-600">{item.price} грн</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        item.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {item.isActive ? 'Активний' : 'Неактивний'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(item)}
                          className="text-sm px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleToggleActive(item)}
                          className={`text-sm px-3 py-1 rounded-lg border ${
                            item.isActive
                              ? 'border-gray-300 text-gray-600 hover:bg-gray-50'
                              : 'border-green-500 text-green-600 hover:bg-green-50'
                          }`}
                        >
                          {item.isActive ? 'Сховати' : 'Показати'}
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-sm px-3 py-1 border border-red-300 text-red-500 rounded-lg hover:bg-red-50"
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminCatalogPage