import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { catalogApi, filamentApi } from '../../api/auth.api'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'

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

const CatalogPage = () => {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { addCatalogItem } = useCartStore()
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc' | 'name'>('newest')
  const [items, setItems] = useState<CatalogItem[]>([])
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [settings, setSettings] = useState<PriceSettings | null>(null)

  const [loading, setLoading] = useState(true)
  const [addedId, setAddedId] = useState<string | null>(null)

  useEffect(() => {
    const fetch = async () => {
      try {
        const [itemsRes, filRes, settingsRes] = await Promise.all([
          catalogApi.getAll(),
          filamentApi.getAvailable(),
          catalogApi.getPriceSettings()
        ])
        setItems(itemsRes.data)
        setFilaments(filRes.data)
        setSettings(settingsRes.data)
      } catch {
        console.error('Помилка завантаження каталогу')
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const TIME_MULTIPLIERS: Record<string, number> = {
    PLA: 1.0,
    PETG: 1.25,
    ABS: 1.3,
    TPU: 2.5
  }

  const getBasePrice = (item: CatalogItem) => {
    if (!item.availableMaterials.length || !filaments.length || !settings) return item.price

    const availableSpools = filaments.filter(f => item.availableMaterials.includes(f.filamentType.material))
    if (!availableSpools.length) return item.price

    const minMaterialPrice = Math.min(...availableSpools.map(f => f.pricePerGram ?? f.filamentType.basePricePerGram))
    const cheapestMaterial = availableSpools.find(f => (f.pricePerGram ?? f.filamentType.basePricePerGram) === minMaterialPrice)?.filamentType.material || 'PLA'

    const materialCost = item.weight * minMaterialPrice

    const multiplier = TIME_MULTIPLIERS[cheapestMaterial] || 1.0
    const timeWithMargin = (item.printTime * multiplier) * (1 + (settings.timeMarginPercent / 100))
    const timeHours = timeWithMargin / 60

    const timeCost = timeHours * (settings.pricePerHour + settings.electricityPerHour)

    const base = materialCost + timeCost
    const total = base * (1 + settings.markupPercent / 100) + item.price

    return Math.round(total)
  }

  const handleAddToCart = (item: CatalogItem) => {
    if (!settings) return

    const defaultMaterial = item.availableMaterials[0]
    const defaultSpool = filaments.find(f => f.filamentType.material === defaultMaterial)
    const materialPricePerGram = defaultSpool?.pricePerGram ?? defaultSpool?.filamentType.basePricePerGram ?? 0

    const materialCost = item.weight * materialPricePerGram
    const multiplier = TIME_MULTIPLIERS[defaultMaterial] || 1.0
    const timeWithMargin = (item.printTime * multiplier) * (1 + (settings.timeMarginPercent / 100))
    const timeHours = timeWithMargin / 60
    const timeCost = timeHours * (settings.pricePerHour + settings.electricityPerHour)

    const base = materialCost + timeCost
    const finalPrice = Math.round(base * (1 + settings.markupPercent / 100) + item.price)

    addCatalogItem({
      catalogItemId: item.id,
      name: item.name,
      price: finalPrice,
      quantity: 1,
      imageUrl: item.imageUrls[0],
      material: defaultMaterial,
      color: defaultSpool?.color,
      filamentId: defaultSpool?.id
    }, user?.id || null)

    setAddedId(item.id)
    setTimeout(() => setAddedId(null), 2000)
  }

  const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60)
    const m = Math.floor(minutes % 60)
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const filteredItems = items
    .filter(item =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sortBy === 'priceAsc') return getBasePrice(a) - getBasePrice(b)
      if (sortBy === 'priceDesc') return getBasePrice(b) - getBasePrice(a)
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'uk')
      return 0 
    })

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Каталог моделей</h1>
          <p className="text-gray-500 mt-2">Готові моделі для друку</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="flex-1 relative">
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Пошук моделей..."
              className="w-full border border-gray-300 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></span>
          </div>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
          >
            <option value="newest">Спочатку нові</option>
            <option value="priceAsc">Ціна: від низької</option>
            <option value="priceDesc">Ціна: від високої</option>
            <option value="name">За назвою (А-Я)</option>
          </select>
        </div>

        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
            <p className="text-4xl mb-4">🖨️</p>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              {search ? 'Нічого не знайдено' : 'Каталог порожній'}
            </h2>
            <p className="text-gray-500">
              {search ? 'Спробуйте інший запит' : "Скоро тут з'являться моделі"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map(item => (
              <div key={item.id} className="bg-white rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div
                  className="h-48 bg-white cursor-pointer overflow-hidden relative flex items-center justify-center border-b border-gray-100"
                  onClick={() => navigate(`/catalog/${item.id}`)}
                >
                  {item.imageUrls[0] ? (
                    <img
                      src={item.imageUrls[0]}
                      alt={item.name}
                      className="w-full h-full object-contain p-4 transition-transform hover:scale-105"
                    />
                  ) : (
                    <div className="text-5xl text-gray-300">🖨️</div>
                  )}
                  {item.availableMaterials.length > 1 && (
                    <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
                      {item.availableMaterials.length} матеріалів
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <h3
                    className="font-bold text-gray-800 text-lg mb-1 cursor-pointer hover:text-purple-600 truncate"
                    onClick={() => navigate(`/catalog/${item.id}`)}
                  >
                    {item.name}
                  </h3>
                  <p className="text-gray-500 text-sm mb-4 line-clamp-2 min-h-10">
                    {item.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 mb-4">
                    <div className="truncate">
                      <span className="text-gray-400">Мат: </span>
                      {item.availableMaterials.join(', ')}
                    </div>
                    <div>
                      <span className="text-gray-400">Час: </span>
                      ~{formatTime(item.printTime)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-400 leading-none mb-1">Ціна від</span>
                      <span className="text-2xl font-bold text-purple-600 leading-none">
                        {getBasePrice(item)} грн
                      </span>
                    </div>
                    <button
                      onClick={() => handleAddToCart(item)}
                      className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        addedId === item.id
                          ? 'bg-green-600 text-white'
                          : 'bg-purple-600 text-white hover:bg-purple-700'
                      }`}
                    >
                      {addedId === item.id ? '✓ Додано' : 'До кошика'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default CatalogPage