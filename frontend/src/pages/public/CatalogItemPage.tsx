import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { catalogApi, filamentApi } from '../../api/auth.api'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'

interface Review {
  id: string
  rating: number
  comment: string | null
  createdAt: string
  user: { firstName: string; lastName: string }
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
  reviews: Review[]
}

interface Filament {
  id: string
  name: string
  color: string
  pricePerGram: number | null
  filamentType: {
    material: string
    basePricePerGram: number
  }
}

interface PriceSettings {
  pricePerHour: number
  markupPercent: number
  depositPercent: number
  complexityMarkup: number
  timeMarginPercent: number
  electricityPerHour: number
}

const CatalogItemPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { addCatalogItem } = useCartStore()
  const [item, setItem] = useState<CatalogItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [selectedMaterial, setSelectedMaterial] = useState<string>('')
  const [selectedFilamentId, setSelectedFilamentId] = useState<string>('')
  const [settings, setSettings] = useState<PriceSettings | null>(null)

  useEffect(() => {
    const fetch = async () => {
      if (!id) return
      try {
        const [res, filRes, settingsRes] = await Promise.all([
          catalogApi.getOne(id),
          filamentApi.getAvailable(),
          catalogApi.getPriceSettings()
        ])
        setItem(res.data)
        setFilaments(filRes.data)
        setSettings(settingsRes.data)

        if (res.data.availableMaterials.length > 0) {
          const firstMat = res.data.availableMaterials[0]
          setSelectedMaterial(firstMat)
          const availableSpools = filRes.data.filter((f: Filament) => f.filamentType.material === firstMat)
          if (availableSpools.length > 0) setSelectedFilamentId(availableSpools[0].id)
        }
      } catch {
        navigate('/catalog')
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [id, navigate])

  const TIME_MULTIPLIERS: Record<string, number> = {
    PLA: 1.0,
    PETG: 1.25,
    ABS: 1.3,
    TPU: 2.5
  }

  const availableSpools = filaments.filter(f => f.filamentType.material === selectedMaterial)
  const selectedSpool = filaments.find(f => f.id === selectedFilamentId)

  // Розрахунок динамічного часу та ціни
  let currentPrice = item?.price || 0
  let calculatedTime = item?.printTime || 0

  if (item && settings && selectedMaterial) {
    const materialPricePerGram = selectedSpool?.pricePerGram ?? selectedSpool?.filamentType.basePricePerGram ?? 0
    const materialCost = item.weight * materialPricePerGram

    const multiplier = TIME_MULTIPLIERS[selectedMaterial] || 1.0
    calculatedTime = item.printTime * multiplier

    const timeWithMargin = calculatedTime * (1 + (settings.timeMarginPercent / 100))
    const timeHours = timeWithMargin / 60

    const timeCost = timeHours * (settings.pricePerHour + settings.electricityPerHour)

    const base = materialCost + timeCost
    currentPrice = Math.round(base * (1 + settings.markupPercent / 100) + item.price)
  }

  const handleMaterialChange = (mat: string) => {
    setSelectedMaterial(mat)
    const spools = filaments.filter(f => f.filamentType.material === mat)
    if (spools.length > 0) setSelectedFilamentId(spools[0].id)
    else setSelectedFilamentId('')
  }

  const handleAddToCart = () => {
    if (!item || !selectedMaterial || !selectedFilamentId) return

    addCatalogItem({
      catalogItemId: item.id,
      name: item.name,
      price: currentPrice, 
      quantity,
      imageUrl: item.imageUrls[0],
      material: selectedMaterial,
      color: selectedSpool?.color,
      filamentId: selectedFilamentId
    }, user?.id || null)

    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }

  const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60)
    const m = Math.floor(minutes % 60)
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const avgRating = item?.reviews.length
    ? (item.reviews.reduce((s, r) => s + r.rating, 0) / item.reviews.length).toFixed(1)
    : null

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  if (!item) return null

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <button
          onClick={() => navigate('/catalog')}
          className="text-gray-500 hover:text-gray-700 text-sm mb-6 block"
        >
          ← Назад до каталогу
        </button>

        <div className="grid grid-cols-2 gap-8 mb-8">
          {/* Зображення */}
          <div>
            <div className="bg-white rounded-2xl overflow-hidden shadow-sm mb-3 h-80 flex items-center justify-center">
              {item.imageUrls[activeImage] ? (
                <img
                  src={item.imageUrls[activeImage]}
                  alt={item.name}
                  className="w-full h-full object-contain p-4"
                />
              ) : (
                <div className="text-6xl text-gray-300">🖨️</div>
              )}
            </div>
            {item.imageUrls.length > 1 && (
              <div className="flex gap-2">
                {item.imageUrls.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 bg-white ${
                      activeImage === i ? 'border-purple-500' : 'border-transparent'
                    }`}
                  >
                    <img src={url} alt="" className="w-full h-full object-contain p-2" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Інфо */}
          <div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">{item.name}</h1>

            {avgRating && (
              <div className="flex items-center gap-2 mb-4">
                <span className="text-yellow-500">★</span>
                <span className="font-medium">{avgRating}</span>
                <span className="text-gray-400 text-sm">({item.reviews.length} відгуків)</span>
              </div>
            )}

            <p className="text-gray-600 mb-6">{item.description}</p>

            <div className="bg-white p-4 rounded-xl border border-gray-100 mb-6 shadow-sm">
              <label className="block text-sm font-bold text-gray-800 mb-3">Оберіть матеріал</label>
              <div className="flex gap-2 flex-wrap">
                {item.availableMaterials.map(mat => (
                  <button
                    key={mat}
                    onClick={() => handleMaterialChange(mat)}
                    className={`px-4 py-2 rounded-lg border-2 font-medium transition-all ${
                      selectedMaterial === mat
                        ? 'border-purple-500 bg-purple-50 text-purple-700'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {mat}
                  </button>
                ))}
              </div>

              {/* ВИБІР КОЛЬОРУ / КОТУШКИ */}
              <div className="mt-4 border-t border-gray-100 pt-4">
                <label className="block text-sm font-bold text-gray-800 mb-3">Оберіть колір (наявні котушки)</label>
                {availableSpools.length === 0 ? (
                  <p className="text-sm text-red-500 bg-red-50 p-3 rounded-lg border border-red-100">
                    На жаль, пластику {selectedMaterial} зараз немає на складі.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {availableSpools.map(spool => (
                      <button
                        key={spool.id}
                        onClick={() => setSelectedFilamentId(spool.id)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 transition-all ${
                          selectedFilamentId === spool.id
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div
                          className="w-5 h-5 rounded-full border border-gray-200 shrink-0 shadow-sm"
                          style={{ backgroundColor: spool.color }}
                        />
                        <div className="text-left">
                          <p className="text-sm font-medium text-gray-800 leading-tight">{spool.name}</p>
                          <p className="text-[10px] text-gray-500 leading-tight">
                            {spool.pricePerGram ?? spool.filamentType.basePricePerGram} грн/г
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Заповнення</p>
                <p className="font-medium text-gray-800">{item.infill}%</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Вага</p>
                <p className="font-medium text-gray-800">~{item.weight}г</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400">Час друку</p>
                <p className="font-medium text-gray-800">~{formatTime(calculatedTime)}</p>
              </div>
            </div>

            <div className="flex items-center gap-4 mb-6">
              <span className="text-3xl font-bold text-purple-600">{currentPrice} грн</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 hover:bg-gray-50"
                >−</button>
                <span className="w-8 text-center font-bold">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-8 h-8 rounded-full border border-gray-300 hover:bg-gray-50"
                >+</button>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleAddToCart}
                disabled={!selectedFilamentId}
                className={`flex-1 py-3 rounded-lg font-medium transition-all ${
                  !selectedFilamentId ? 'opacity-50 cursor-not-allowed bg-gray-400 text-white' :
                  added
                    ? 'bg-green-600 text-white'
                    : 'bg-purple-600 text-white hover:bg-purple-700'
                }`}
              >
                {added ? '✓ Додано до кошика' : 'Додати до кошика'}
              </button>
              <button
                onClick={() => { handleAddToCart(); navigate('/cart') }}
                disabled={!selectedFilamentId}
                className={`px-6 py-3 rounded-lg font-medium border transition-all ${
                  !selectedFilamentId 
                    ? 'border-gray-300 text-gray-400 cursor-not-allowed opacity-50' 
                    : 'border-purple-600 text-purple-600 hover:bg-purple-50'
                }`}
              >
                Купити зараз
              </button>
            </div>
          </div>
        </div>

        {/* Відгуки */}
        {item.reviews.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4">
              Відгуки ({item.reviews.length})
            </h2>
            <div className="flex flex-col gap-4">
              {item.reviews.map(review => (
                <div key={review.id} className="border-b pb-4 last:border-0">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm font-bold">
                      {review.user.firstName[0]}
                    </div>
                    <div>
                      <p className="font-medium text-gray-800 text-sm">
                        {review.user.firstName} {review.user.lastName}
                      </p>
                      <div className="flex gap-0.5">
                        {[1,2,3,4,5].map(s => (
                          <span key={s} className={s <= review.rating ? 'text-yellow-500' : 'text-gray-300'}>★</span>
                        ))}
                      </div>
                    </div>
                    <span className="text-xs text-gray-400 ml-auto">
                      {new Date(review.createdAt).toLocaleDateString('uk-UA')}
                    </span>
                  </div>
                  {review.comment && (
                    <p className="text-gray-600 text-sm ml-11">{review.comment}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default CatalogItemPage