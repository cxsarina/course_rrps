import { useEffect, useState } from 'react'
import { filamentApi } from '../../api/auth.api'
import { useAuthStore } from '../../store/authStore'

interface FilamentType {
  id: string
  material: string
  basePricePerGram: number
}

interface Filament {
  id: string
  name: string
  color: string
  brand: string
  weightTotal: number
  weightLeft: number
  pricePerGram: number | null
  minWeightAlert: number
  isActive: boolean
  filamentType: FilamentType
}

// Типізація для помилок API
interface ApiError {
  response?: {
    data?: {
      message?: string
    }
  }
}

const materialColors: Record<string, string> = {
  PLA: 'bg-green-100 text-green-700',
  PETG: 'bg-blue-100 text-blue-700',
  ABS: 'bg-orange-100 text-orange-700',
  TPU: 'bg-purple-100 text-purple-700',
}

const FilamentsPage = () => {
  const { user } = useAuthStore()
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [types, setTypes] = useState<FilamentType[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showTypeForm, setShowTypeForm] = useState(false)
  
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const [editFilament, setEditFilament] = useState<Filament | null>(null)
  const [typePrices, setTypePrices] = useState<Record<string, number>>({})
  const [adjustingId, setAdjustingId] = useState<string | null>(null)
  const [adjustValue, setAdjustValue] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [editForm, setEditForm] = useState({
    pricePerGram: '',
    weightLeft: 0,
    minWeightAlert: 50,
    isActive: true,
    color: '#ffffff',
    name: '',
  })

  const [newFilament, setNewFilament] = useState({
    name: '',
    filamentTypeId: '',
    color: '#ffffff',
    brand: '',
    weightTotal: 1000,
    pricePerGram: '',
    minWeightAlert: 50,
  })

  const [newType, setNewType] = useState({
    material: 'PLA',
    basePricePerGram: 0,
  })

  const fetchData = async () => {
    try {
      const [filamentsRes, typesRes] = await Promise.all([
        filamentApi.getAll(),
        filamentApi.getTypes(),
      ])
      setFilaments(filamentsRes.data)
      setTypes(typesRes.data)
      
      const pricesMap: Record<string, number> = {}
      typesRes.data.forEach((t: FilamentType) => {
        pricesMap[t.id] = t.basePricePerGram
      })
      setTypePrices(pricesMap)
    } catch {
      console.error('Помилка завантаження')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleAddFilament = async () => {
    setError('')
    
    if (!newFilament.name.trim()) return setError('Введіть назву котушки')
    if (!newFilament.filamentTypeId) return setError('Оберіть тип пластику зі списку')
    if (newFilament.weightTotal <= 0) return setError('Вага має бути більшою за 0')

    try {
      await filamentApi.create({
        ...newFilament,
        weightTotal: Number(newFilament.weightTotal),
        pricePerGram: newFilament.pricePerGram ? Number(newFilament.pricePerGram) : undefined,
      })
      setShowAddForm(false)
      setNewFilament({ name: '', filamentTypeId: '', brand: '', color: '#ffffff', weightTotal: 1000, pricePerGram: '', minWeightAlert: 50 })
      setSuccess('Котушку додано!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch (err) {
      const apiError = err as ApiError
      setError(apiError.response?.data?.message || 'Помилка додавання котушки на сервері')
    }
  }
  const handleAdjustWeight = async (filamentId: string) => {
    const delta = Number(adjustValue)
    if (!delta || isNaN(delta)) return setError('Введіть коректне число')

    try {
      await filamentApi.adjustWeight(filamentId, { delta, reason: adjustReason })
      setSuccess(`Залишок ${delta > 0 ? 'збільшено' : 'зменшено'} на ${Math.abs(delta)}г`)
      setTimeout(() => setSuccess(''), 3000)
      setAdjustingId(null)
      setAdjustValue('')
      setAdjustReason('')
      fetchData()
    } catch {
      setError('Помилка коригування залишку')
    }
  }
  const handleAddType = async () => {
    setError('')
    
    if (newType.basePricePerGram <= 0) return setError('Базова ціна має бути більшою за 0')
    
    if (types.some(t => t.material === newType.material)) {
      return setError(`Тип пластику ${newType.material} вже існує. Змініть його ціну у списку вище.`)
    }

    try {
      await filamentApi.createType(newType)
      setNewType({ material: 'PLA', basePricePerGram: 0 })
      setSuccess('Тип пластику додано!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch (err) {
      const apiError = err as ApiError
      setError(apiError.response?.data?.message || 'Помилка додавання типу')
    }
  }

  const handleUpdateTypePrice = async (id: string) => {
    setError('')
    try {
      await filamentApi.updateType(id, { basePricePerGram: Number(typePrices[id]) })
      setSuccess('Базову ціну оновлено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch {
      setError('Помилка оновлення ціни типу')
    }
  }

  const handleToggleActive = async (filament: Filament) => {
    try {
      await filamentApi.update(filament.id, { isActive: !filament.isActive })
      fetchData()
    } catch {
      console.error('Помилка оновлення')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Видалити котушку? Це дія незворотна.')) return
    try {
      await filamentApi.delete(id)
      setSuccess('Котушку видалено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch {
      setError('Помилка видалення (можливо котушка прив\'язана до замовлення)')
    }
  }

  const handleEdit = (filament: Filament) => {
    setError('')
    setEditFilament(filament)
    setEditForm({
      pricePerGram: filament.pricePerGram?.toString() || '',
      weightLeft: filament.weightLeft,
      minWeightAlert: filament.minWeightAlert,
      isActive: filament.isActive,
      color: filament.color,
      name: filament.name,
    })
  }

  const handleSaveEdit = async () => {
    if (!editFilament) return
    setError('')
    
    if (!editForm.name.trim()) return setError('Введіть назву котушки')
    if (editForm.weightLeft < 0) return setError('Залишок не може бути меншим за 0')

    try {
      await filamentApi.update(editFilament.id, {
        name: editForm.name,
        color: editForm.color,
        weightLeft: Number(editForm.weightLeft),
        pricePerGram: editForm.pricePerGram ? Number(editForm.pricePerGram) : null,
        isActive: editForm.isActive,
        minWeightAlert: Number(editForm.minWeightAlert),
      })
      setEditFilament(null)
      setSuccess('Котушку оновлено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch {
      setError('Помилка оновлення котушки')
    }
  }

  const getWeightPercent = (left: number, total: number) =>
    Math.round((left / total) * 100)

  const getWeightColor = (left: number, alert: number) => {
    if (left <= alert) return 'bg-red-500'
    if (left <= alert * 2) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">

        {/* Заголовок */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Склад пластику
            <span className="ml-3 text-lg font-normal text-gray-500">
              ({filaments.length} котушок)
            </span>
          </h1>
          {user?.role === 'ADMIN' && (
            <div className="flex gap-3">
              <button
                onClick={() => { setShowTypeForm(!showTypeForm); setShowAddForm(false); setError(''); }}
                className={`border px-4 py-2 rounded-lg transition-all ${
                  showTypeForm 
                    ? 'bg-purple-50 border-purple-600 text-purple-700' 
                    : 'border-purple-600 text-purple-600 hover:bg-purple-50'
                }`}
              >
                ⚙️ Типи пластику
              </button>
              <button
                onClick={() => { setShowAddForm(!showAddForm); setShowTypeForm(false); setError(''); }}
                className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
              >
                + Додати котушку
              </button>
            </div>
          )}
        </div>

        {/* БЛОК УСПІХУ ТА ПОМИЛОК */}
        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6 shadow-sm border border-green-100">
            {success} ✓
          </div>
        )}
        {error && (
          <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-6 shadow-sm border border-red-100">
            {error} ❌
          </div>
        )}

        {/* Управління типами пластику */}
        {showTypeForm && user?.role === 'ADMIN' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6 border border-purple-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-800">Управління базовими цінами</h2>
              <button onClick={() => { setShowTypeForm(false); setError(''); }} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>

            <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {types.map(t => (
                <div key={t.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-200">
                  <span className="font-bold text-gray-800 w-16">{t.material}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={typePrices[t.id] ?? ''}
                      onChange={(e) => setTypePrices({ ...typePrices, [t.id]: Number(e.target.value) })}
                      className="w-24 border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple-500 text-center"
                    />
                    <span className="text-sm text-gray-500">грн/г</span>
                  </div>
                  <button 
                    onClick={() => handleUpdateTypePrice(t.id)}
                    className="bg-purple-100 text-purple-700 px-4 py-1.5 rounded-lg hover:bg-purple-200 text-sm font-medium transition-colors"
                  >
                    Зберегти
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100 pt-5">
              <h3 className="text-sm font-bold text-gray-700 mb-3">Додати новий тип матеріалу</h3>
              <div className="flex gap-4 items-end">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Матеріал</label>
                  <select
                    value={newType.material}
                    onChange={e => setNewType({ ...newType, material: e.target.value })}
                    className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="PLA">PLA</option>
                    <option value="PETG">PETG</option>
                    <option value="ABS">ABS</option>
                    <option value="TPU">TPU</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Базова ціна за грам (грн)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newType.basePricePerGram}
                    onChange={e => setNewType({ ...newType, basePricePerGram: Number(e.target.value) })}
                    className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 w-40"
                  />
                </div>
                <button
                  onClick={handleAddType}
                  className="bg-gray-800 text-white px-6 py-2 rounded-lg hover:bg-gray-900"
                >
                  Створити
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Форма додавання котушки */}
        {showAddForm && user?.role === 'ADMIN' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6 border border-purple-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-800">Нова котушка на склад</h2>
              <button onClick={() => { setShowAddForm(false); setError(''); }} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-500 mb-1">Назва *</label>
                <input
                  value={newFilament.name}
                  onChange={e => setNewFilament({ ...newFilament, name: e.target.value })}
                  placeholder="Наприклад: PLA Білий Premium"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">Виробник</label>
                <input
                  value={newFilament.brand}
                  onChange={e => setNewFilament({ ...newFilament, brand: e.target.value })}
                  placeholder="Наприклад: Bambu, eSUN, Polymaker"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">Тип пластику *</label>
                <select
                  value={newFilament.filamentTypeId}
                  onChange={e => setNewFilament({ ...newFilament, filamentTypeId: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                >
                  <option value="">Оберіть тип зі списку</option>
                  {types.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.material} — {t.basePricePerGram} грн/г
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">Колір</label>
                  <div className="flex items-center gap-3 bg-gray-50 p-1.5 rounded-lg border border-gray-200">
                    <input
                      type="color"
                      value={newFilament.color || '#ffffff'}
                      onChange={e => setNewFilament({ ...newFilament, color: e.target.value })}
                      className="w-10 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                    />
                    <input
                      type="text"
                      value={newFilament.color}
                      onChange={e => setNewFilament({ ...newFilament, color: e.target.value })}
                      placeholder="#FF0000"
                      className="flex-1 border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    />
                    <div
                      className="w-8 h-8 rounded-full border border-gray-300 shrink-0 shadow-sm"
                      style={{ backgroundColor: newFilament.color || '#ffffff' }}
                    />
                  </div>
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">Вага котушки (г) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={newFilament.weightTotal}
                  onChange={e => setNewFilament({ ...newFilament, weightTotal: Number(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">
                  Своя ціна за грам (грн) <span className="text-gray-400">— необов'язково</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={newFilament.pricePerGram}
                  onChange={e => setNewFilament({ ...newFilament, pricePerGram: e.target.value })}
                  placeholder="Залиште пустим для базової ціни"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">Поріг попередження (г)</label>
                <input
                  type="number"
                  step="0.01"
                  value={newFilament.minWeightAlert}
                  onChange={e => setNewFilament({ ...newFilament, minWeightAlert: Number(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
            <div className="flex gap-4 mt-6">
              <button
                onClick={handleAddFilament}
                className="bg-purple-600 text-white px-6 py-2.5 rounded-lg hover:bg-purple-700 font-medium"
              >
                Додати котушку
              </button>
              <button
                onClick={() => { setShowAddForm(false); setError(''); }}
                className="border border-gray-300 px-6 py-2.5 rounded-lg hover:bg-gray-50 font-medium text-gray-700"
              >
                Скасувати
              </button>
            </div>
          </div>
        )}

        {/* Список котушок */}
        {filaments.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
            <p className="text-4xl mb-4">🧵</p>
            <p className="text-gray-500">Склад порожній. Додайте першу котушку!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filaments.map(filament => (
              <div
                key={filament.id}
                className={`bg-white rounded-2xl shadow-sm p-6 flex flex-col justify-between ${!filament.isActive ? 'opacity-60 bg-gray-50' : ''}`}
              >
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-gray-800">{filament.name}</h3>
                      
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${materialColors[filament.filamentType.material]}`}>
                          {filament.filamentType.material}
                        </span>
                        {filament.brand && (
                          <span className="text-xs text-gray-400 font-medium">{filament.brand}</span>
                        )}
                        <div className="flex items-center gap-1.5 ml-1">
                          <div
                            className="w-4 h-4 rounded-full border border-gray-300 shrink-0 shadow-sm"
                            style={{ backgroundColor: filament.color }}
                          />
                        </div>
                      </div>
                    </div>
                    {!filament.isActive && (
                      <span className="text-xs bg-gray-200 text-gray-500 px-2 py-1 rounded-full font-medium">
                        Схована
                      </span>
                    )}
                  </div>

                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-500">Залишок</span>
                      <span className="font-bold text-gray-700">
                        {filament.weightLeft}г / <span className="font-normal text-gray-400">{filament.weightTotal}г</span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
                      <div
                        className={`h-full transition-all ${getWeightColor(filament.weightLeft, filament.minWeightAlert)}`}
                        style={{ width: `${getWeightPercent(filament.weightLeft, filament.weightTotal)}%` }}
                      />
                    </div>
                    {filament.weightLeft <= filament.minWeightAlert && (
                      <p className="text-red-600 text-xs mt-1.5 font-medium flex items-center gap-1">
                        ⚠️ Залишок менше порогу ({filament.minWeightAlert}г)!
                      </p>
                    )}
                  </div>

                  <div className="text-sm text-gray-500 mb-4 bg-gray-50 p-2.5 rounded-lg border border-gray-100 flex justify-between items-center">
                    <span>Ціна матеріалу:</span>
                    <span className="font-bold text-gray-800">
                      {filament.pricePerGram ?? filament.filamentType.basePricePerGram} грн/г
                      {filament.pricePerGram && <span className="text-xs text-blue-500 ml-1 font-normal bg-blue-50 px-1.5 py-0.5 rounded">власна</span>}
                    </span>
                  </div>
                </div>

                {(user?.role === 'ADMIN' || user?.role === 'OPERATOR') && (
                  <div className="mt-auto pt-4 border-t border-gray-100">

                    {/* Коригування залишку — оператор і адмін */}
                    {adjustingId === filament.id ? (
                      <div className="flex flex-col gap-2 mb-2">
                        <input
                          type="number"
                          value={adjustValue}
                          onChange={e => setAdjustValue(e.target.value)}
                          placeholder="-15 (брак) або +50 (дозаправка)"
                          className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <input
                          value={adjustReason}
                          onChange={e => setAdjustReason(e.target.value)}
                          placeholder="Причина (необов'язково)"
                          className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAdjustWeight(filament.id)}
                            className="flex-1 bg-purple-600 text-white py-1.5 rounded-lg text-sm hover:bg-purple-700"
                          >
                            Зберегти
                          </button>
                          <button
                            onClick={() => { setAdjustingId(null); setAdjustValue(''); setAdjustReason('') }}
                            className="flex-1 border border-gray-300 py-1.5 rounded-lg text-sm hover:bg-gray-50"
                          >
                            Скасувати
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setAdjustingId(filament.id)}
                        className="w-full text-sm py-2 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 font-medium mb-2"
                      >
                        ⚖️ Коригувати залишок
                      </button>
                    )}

                    {/* Редаг./Сховати/🗑 — тільки адмін */}
                    {user?.role === 'ADMIN' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(filament)}
                          className="flex-1 text-sm py-2 rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50 transition-colors font-medium"
                        >
                          ✏️ Редаг.
                        </button>
                        <button
                          onClick={() => handleToggleActive(filament)}
                          className={`flex-1 text-sm py-2 rounded-lg border transition-colors font-medium ${
                            filament.isActive
                              ? 'border-gray-300 text-gray-600 hover:bg-gray-100'
                              : 'border-green-300 text-green-600 hover:bg-green-50'
                          }`}
                        >
                          {filament.isActive ? 'Сховати' : 'Показати'}
                        </button>
                        <button
                          onClick={() => handleDelete(filament.id)}
                          className="text-sm py-2 px-3 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                        >
                          🗑
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Модальне вікно редагування котушки */}
        {editFilament && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-gray-800">
                  Редагувати котушку
                </h3>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${materialColors[editFilament.filamentType.material]}`}>
                  {editFilament.filamentType.material}
                </span>
              </div>

              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-sm text-gray-500 mb-1 font-medium">Назва *</label>
                  <input
                    value={editForm.name}
                    onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-gray-50 focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-500 mb-1 font-medium">Колір</label>
                  <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-lg border border-gray-200">
                    <input
                      type="color"
                      value={editForm.color}
                      onChange={e => setEditForm({ ...editForm, color: e.target.value })}
                      className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={editForm.color}
                      onChange={e => setEditForm({ ...editForm, color: e.target.value })}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm uppercase font-mono"
                    />
                    <div
                      className="w-8 h-8 rounded-full border border-gray-300 shrink-0 shadow-sm"
                      style={{ backgroundColor: editForm.color }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-500 mb-1 font-medium">
                    Своя ціна за грам (грн)
                    <span className="text-gray-400 ml-1 font-normal">
                      — базова: {editFilament.filamentType.basePricePerGram} грн
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editForm.pricePerGram}
                    onChange={e => setEditForm({ ...editForm, pricePerGram: e.target.value })}
                    placeholder="Залиш пустим для базової ціни"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-gray-50 focus:bg-white transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-500 mb-1 font-medium">Залишок (г) *</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.weightLeft}
                      onChange={e => setEditForm({ ...editForm, weightLeft: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-gray-50 focus:bg-white transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-500 mb-1 font-medium">Поріг тривоги (г)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.minWeightAlert}
                      onChange={e => setEditForm({ ...editForm, minWeightAlert: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-gray-50 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div className="mt-2 bg-purple-50 p-3 rounded-lg border border-purple-100">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <div
                      onClick={() => setEditForm({ ...editForm, isActive: !editForm.isActive })}
                      className={`w-12 h-6 rounded-full transition-colors relative ${
                        editForm.isActive ? 'bg-purple-600' : 'bg-gray-400'
                      }`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow absolute top-0.5 transition-transform ${
                        editForm.isActive ? 'translate-x-6' : 'translate-x-0.5'
                      }`} />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-gray-800 block">
                        {editForm.isActive ? 'Котушка активна' : 'Котушка схована'}
                      </span>
                      <span className="text-xs text-gray-500">
                        {editForm.isActive ? 'Доступна для вибору клієнтами' : 'Не відображається в каталозі'}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 bg-purple-600 text-white py-2.5 rounded-lg hover:bg-purple-700 font-bold transition-colors shadow-sm"
                >
                  Зберегти зміни
                </button>
                <button
                  onClick={() => { setEditFilament(null); setError(''); }}
                  className="flex-1 border border-gray-300 bg-gray-50 py-2.5 rounded-lg hover:bg-gray-100 font-medium text-gray-700 transition-colors"
                >
                  Скасувати
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

export default FilamentsPage