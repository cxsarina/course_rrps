import { useState, useEffect, startTransition } from 'react'
import { useNavigate } from 'react-router-dom'
import { modelApi, filamentApi} from '../../api/auth.api'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'

interface OrderData {
  file: {
    originalName: string
    filename: string
    fileUrl: string
    format: string
  }
  analysis: {
    features: {
      size_x: number
      size_y: number
      size_z: number
      complexity_score: number
    }
    recommendations: {
      material: string
      infill: number
      needs_supports: boolean
    }
    issues: Array<{ type: string; severity: string; message: string }>
  }
}

interface SliceResult {
  filament_used_g: number
  estimated_time_minutes: number
  has_supports: boolean
  source?: string
  slicedFileUrl?: string
  price?: {
    materialCost: number
    timeCost: number
    complexityFee: number
    subtotal: number
    markup: number
    total: number
    totalWithQuantity: number
    breakdown: {
      weightG: number
      timeHours: number
      complexityPercent: number
      pricePerGram: number
      pricePerHour: number
      markupPercent: number
    }
  }
}
interface Filament {
  id: string
  name: string
  color: string
  weightLeft: number
  pricePerGram: number | null
  filamentType: {
    material: string
    basePricePerGram: number
  }
}

const MATERIALS = [
  { value: 'PLA', label: 'PLA — Стандартний', description: 'Найпопулярніший матеріал для більшості моделей' },
  { value: 'PETG', label: 'PETG — Міцний', description: 'Міцніший і гнучкіший ніж PLA' },
  { value: 'ABS', label: 'ABS — Термостійкий', description: 'Для деталей що зазнають нагріву' },
  { value: 'TPU', label: 'TPU — Гнучкий', description: 'Для гнучких та еластичних деталей' },
]

const LAYER_HEIGHTS = [
  { value: '0.08', label: '0.08мм — Висока якість (повільно)' },
  { value: '0.12', label: '0.12мм — Гарна якість' },
  { value: '0.20', label: '0.20мм — Стандарт (рекомендовано)' },
  { value: '0.24', label: '0.24мм — Швидко' },
  { value: '0.28', label: '0.28мм — Дуже швидко' },
]

const CustomOrderSettingsPage = () => {
  const navigate = useNavigate()
  const [orderData, setOrderData] = useState<OrderData | null>(null)
  const [material, setMaterial] = useState('PLA')
  const [infill, setInfill] = useState(20)
  const [layerHeight, setLayerHeight] = useState('0.20')
  const [supports, setSupports] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [selectedFilamentId, setSelectedFilamentId] = useState<string>('')
  const [loadingFilaments, setLoadingFilaments] = useState(false)
  const [slicing, setSlicing] = useState(false)
  const [sliceResult, setSliceResult] = useState<SliceResult | null>(null)
  const [error, setError] = useState('')
  const { user } = useAuthStore()
  const { addCustomItem } = useCartStore()
  
  const loadFilaments = async (mat: string) => {
    setLoadingFilaments(true)
    setSelectedFilamentId('')
    try {
      const res = await filamentApi.getAvailable(mat)
      setFilaments(res.data)
      if (res.data.length > 0) {
        setSelectedFilamentId(res.data[0].id)
      }
    } catch {
      console.error('Помилка завантаження кольорів')
    } finally {
      setLoadingFilaments(false)
    }
  }

  useEffect(() => {
    const data = sessionStorage.getItem('customOrder')
    if (!data) {
      navigate('/custom-order')
      return
    }
    const parsed = JSON.parse(data) as OrderData
    setOrderData(parsed)

    const mat = parsed.analysis?.recommendations?.material || 'PLA'
    const inf = parsed.analysis?.recommendations?.infill || 20
    const sup = parsed.analysis?.recommendations?.needs_supports || false

    setMaterial(mat)
    setInfill(inf)
    setSupports(sup)
    loadFilaments(mat)
  }, [navigate])

  const handleMaterialChange = (mat: string) => {
    setMaterial(mat)
    setSliceResult(null)
    loadFilaments(mat)
  }

  const handleCalculate = async () => {
  if (!orderData) return
  setSlicing(true)
  setError('')

  try {
    const res = await modelApi.slice({
      filename: orderData.file.filename,
      material,
      infill,
      supports,
      layerHeight,
      filamentId: selectedFilamentId,
      complexityScore: orderData.analysis?.features?.complexity_score || 0.3,
      quantity,
    })
    startTransition(() => {
      setSliceResult(res.data)
      setSlicing(false)
    })
  } catch {
    setError('Помилка розрахунку. Спробуйте ще раз.')
    setSlicing(false)
  }
  }
    const handleAddToCart = () => {
      if (!orderData || !sliceResult || !selectedFilamentId) return

      addCustomItem({
        filename: orderData.file.filename,
        originalName: orderData.file.originalName,
        fileUrl: orderData.file.fileUrl,
        material,
        infill,
        layerHeight,
        supports,
        filamentId: selectedFilamentId,
        filamentColor: selectedFilament?.color || '#ffffff',
        filamentName: selectedFilament?.name || '',
        quantity,
        price: sliceResult.price?.total || 0,
        sliceData: sliceResult,
        slicedFileUrl: sliceResult.slicedFileUrl,
        analysisData: {
          features: orderData.analysis?.features,
          recommendations: orderData.analysis?.recommendations,
          issues: orderData.analysis?.issues || [],  
        },
      }, user?.id || null)


      sessionStorage.removeItem('customOrder')
      navigate('/cart')
    }
 
  const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const selectedFilament = filaments.find(f => f.id === selectedFilamentId)

  const pricePerGram = selectedFilament
    ? (selectedFilament.pricePerGram ?? selectedFilament.filamentType.basePricePerGram)
    : 0

  const calculatePrice = () => {
    if (!sliceResult || !pricePerGram) return null
    const materialCost = sliceResult.filament_used_g * pricePerGram * quantity
    return Math.round(materialCost * 1.3) // +30% націнка
  }

  if (!orderData) return null

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">

        {/* Заголовок */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate('/custom-order')}
            className="text-gray-500 hover:text-gray-700 text-sm"
          >
            ← Назад
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Параметри друку</h1>
            <p className="text-gray-500 text-sm mt-1">{orderData.file.originalName}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Блок- Параметрів */}
          <div className="col-span-2 flex flex-col gap-6">

            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Матеріал</h2>
              <div className="grid grid-cols-2 gap-3">
                {MATERIALS.map(m => (
                  <button
                    key={m.value}
                    onClick={() => handleMaterialChange(m.value)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      material === m.value
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-medium text-gray-800">{m.label}</div>
                    <div className="text-xs text-gray-500 mt-1">{m.description}</div>
                    {orderData.analysis?.recommendations?.material === m.value && (
                      <span className="text-xs text-purple-600 font-medium mt-1 block">
                        Рекомендація AI
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Колір пластику</h2>
              {loadingFilaments ? (
                <p className="text-gray-500 text-sm">Завантаження кольорів...</p>
              ) : filaments.length === 0 ? (
                <div className="p-4 bg-yellow-50 rounded-xl text-yellow-700 text-sm">
                  ⚠️ На складі немає доступного {material} пластику. Зверніться до підтримки.
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {filaments.map(f => (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFilamentId(f.id)}
                      className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 transition-all ${
                        selectedFilamentId === f.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div
                        className="w-6 h-6 rounded-full border border-gray-200 flex-shrink-0"
                        style={{ backgroundColor: f.color }}
                      />
                      <div className="text-left">
                        <p className="text-sm font-medium text-gray-800">{f.name}</p>
                        <p className="text-xs text-gray-500">Залишок: {f.weightLeft}г</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">
                Заповнення (Infill) — {infill}%
              </h2>
              <input
                type="range"
                min="5"
                max="80"
                step="1"
                value={infill}
                onChange={e => { setInfill(Number(e.target.value)); setSliceResult(null) }}
                className="w-full accent-purple-600"
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>5% — Легкий</span>
                <span>40% — Міцний</span>
                <span>80% — Суцільний</span>
              </div>
              {orderData.analysis?.recommendations?.infill && (
                <p className="text-xs text-purple-600 mt-2">
                  AI рекомендує: {orderData.analysis.recommendations.infill}%
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Висота шару</h2>
              <div className="flex flex-col gap-2">
                {LAYER_HEIGHTS.map(l => (
                  <button
                    key={l.value}
                    onClick={() => { setLayerHeight(l.value); setSliceResult(null) }}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      layerHeight === l.value
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <span className="text-sm font-medium text-gray-800">{l.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Додаткові параметри</h2>
              <div className="flex flex-col gap-4">

                <label className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-800">Підтримки</p>
                    <p className="text-sm text-gray-500">Для нависаючих елементів</p>
                    {orderData.analysis?.recommendations?.needs_supports && (
                      <p className="text-xs text-orange-500 mt-1">⚠️ AI рекомендує увімкнути</p>
                    )}
                  </div>
                  <div
                    onClick={() => { setSupports(!supports); setSliceResult(null) }}
                    className={`w-12 h-6 rounded-full cursor-pointer transition-colors relative ${
                      supports ? 'bg-purple-600' : 'bg-gray-300'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow absolute top-0.5 transition-transform ${
                      supports ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </div>
                </label>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-800">Кількість копій</p>
                    <p className="text-sm text-gray-500">Скільки штук надрукувати</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 hover:bg-gray-50 font-bold text-lg"
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-bold text-lg">{quantity}</span>
                    <button
                      onClick={() => setQuantity(quantity + 1)}
                      className="w-8 h-8 rounded-full border border-gray-300 hover:bg-gray-50 font-bold text-lg"
                    >
                      +
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Блок- Результат */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm p-6 sticky top-4">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Підсумок</h2>

              <div className="flex flex-col gap-3 mb-6 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Матеріал</span>
                  <span className="font-medium">{material}</span>
                </div>
                {selectedFilament && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Колір</span>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded-full border border-gray-200"
                        style={{ backgroundColor: selectedFilament.color }}
                      />
                      <span className="font-medium">{selectedFilament.name}</span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-500">Заповнення</span>
                  <span className="font-medium">{infill}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Висота шару</span>
                  <span className="font-medium">{layerHeight}мм</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Підтримки</span>
                  <span className="font-medium">{supports ? 'Так' : 'Ні'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Кількість</span>
                  <span className="font-medium">{quantity} шт</span>
                </div>
              </div>

              {sliceResult && (
              <div className="border-t pt-4 mb-6">
                <div className="flex flex-col gap-2 text-sm mb-4">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Вага пластику</span>
                    <span className="font-medium">
                      ~{sliceResult.filament_used_g}г
                      {quantity > 1 && ` × ${quantity} шт`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Орієнтовний час друку</span>
                    <span className="font-medium">{formatTime(sliceResult.estimated_time_minutes)}</span>
                  </div>
                  {sliceResult.price && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Вартість матеріалу</span>
                    <span className="font-medium">{sliceResult.price.materialCost} грн</span>
                  </div>
                  )}
                </div>

                {sliceResult.price ? (
                  <div className="flex justify-between text-lg font-bold border-t pt-3">
                    <span>До сплати</span>
                    <span className="text-purple-600">{sliceResult.price.totalWithQuantity} грн</span>
                  </div>
                ) : calculatePrice() !== null ? (
                  <div className="flex justify-between text-lg font-bold border-t pt-3">
                    <span>До сплати</span>
                    <span className="text-purple-600">{calculatePrice()} грн</span>
                  </div>
                ) : null}
              </div>
              )}

              {!sliceResult && (
              <div className="border-t pt-4 mb-6">
                <p className="text-sm text-gray-400 text-center">
                  Натисніть "Розрахувати" щоб отримати точну ціну
                </p>
              </div>
              )}

              {error && (
                <p className="text-red-500 text-sm mb-4">{error}</p>
              )}

              {!sliceResult ? (
                <button
                  onClick={handleCalculate}
                  disabled={slicing || !selectedFilamentId}
                  className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {slicing ? (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                      <div className="bg-white rounded-2xl p-8 text-center max-w-sm">
                        <div className="text-4xl mb-4 animate-spin">⚙️</div>
                        <h3 className="text-lg font-bold text-gray-800 mb-2">Розраховуємо вартість</h3>
                        <p className="text-gray-500 text-sm">Слайсинг моделі може зайняти 1-3 хвилини для великих файлів</p>
                        <div className="mt-4 w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-purple-600 rounded-full animate-pulse w-3/4" />
                        </div>
                      </div>
                    </div>
                  ) : (
                    'Розрахувати вартість'
                  )}
                </button>
              ) : (
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setSliceResult(null)}
                    className="w-full border border-gray-300 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
                  >
                    Змінити параметри
                  </button>
                  <button
                  onClick={handleAddToCart}
                  disabled={!selectedFilamentId || !sliceResult}
                  className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                  >
                    Додати до кошика 🛒
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CustomOrderSettingsPage