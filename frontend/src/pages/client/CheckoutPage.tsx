import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'
import { orderApi } from '../../api/auth.api'
import type { CatalogCartItem, CustomCartItem } from '../../store/cartStore'

const DELIVERY_OPTIONS = [
  { id: 'np_branch', label: 'Самовивіз з відділення', courier: false, service: 'Нова Пошта', icon: '🟡' },
  { id: 'np_courier', label: 'Кур\'єр', courier: true, service: 'Нова Пошта', icon: '🟡' },
  { id: 'np_postamat', label: 'Самовивіз з поштомату', courier: false, service: 'Нова Пошта', icon: '🟡' },
  { id: 'up_branch', label: 'Самовивіз з відділення', courier: false, service: 'Укрпошта', icon: '🔵' },
  { id: 'up_courier', label: 'Кур\'єр', courier: true, service: 'Укрпошта', icon: '🔵' },
]

const CheckoutPage = () => {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { getItems, getTotalPrice, clearCart } = useCartStore()
  const items = getItems(user?.id || null)
  const total = getTotalPrice(user?.id || null)

  const [deliveryOption, setDeliveryOption] = useState(DELIVERY_OPTIONS[0])
  const [city, setCity] = useState('')
  const [branchOrAddress, setBranchOrAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [contactPhone, setContactPhone] = useState(user?.phone || '')

  const getPaymentInfo = () => {
    if (total <= 200) {
      return { requiresDeposit: false, depositAmount: total, remainingAmount: 0 }
    }
    const deposit = Math.round(total * 0.5)
    return { requiresDeposit: true, depositAmount: deposit, remainingAmount: total - deposit }
  }

  const paymentInfo = getPaymentInfo()

  const handleSubmit = async () => {
    if (!contactPhone.trim()) {
      setError('Вкажіть номер телефону для зв\'язку')
      return
    }

    if (!user && !guestEmail.trim()) {
      setError('Вкажіть email')
      return
    }

    if (!city.trim() || !branchOrAddress.trim()) {
      setError('Заповніть місто та ' + (deliveryOption.courier ? 'адресу' : 'номер відділення'))
      return
    }

    setLoading(true)
    setError('')

    const fullAddress = `${deliveryOption.service} — ${deliveryOption.label}, м. ${city}, ${deliveryOption.courier ? 'адреса: ' : 'відділення '}${branchOrAddress}`

    try {
      await orderApi.create({
        items: items.map(item => {
          if (item.type === 'CUSTOM') {
            const c = item as CustomCartItem
            return {
              type: 'CUSTOM',
              filename: c.filename,
              originalName: c.originalName,
              fileFormat: 'STL',
              material: c.material,
              infill: c.infill,
              layerHeight: c.layerHeight,
              supports: c.supports,
              quantity: c.quantity,
              filamentId: c.filamentId,
              price: c.price,
              analysisFeatures: c.analysisData?.features,
              recommendations: c.analysisData?.recommendations,
              sliceData: c.sliceData,
            }
          } else {
            const cat = item as CatalogCartItem
            return {
              type: 'CATALOG',
              catalogItemId: cat.catalogItemId,
              name: cat.name,
              quantity: cat.quantity,
              price: cat.price,
              material: cat.material,
              filamentId: cat.filamentId,
            }
          }
        }),
        deliveryAddress: fullAddress,
        deliveryService: deliveryOption.service,
        totalPrice: total,
        guestPhone: contactPhone.trim(),
        ...(!user && { guestEmail: guestEmail.trim() }),
      })

      clearCart(user?.id || null)
      navigate('/orders')

    } catch (err) {
      const error = err as { response?: { data?: { message?: string } } }
      setError(error.response?.data?.message || 'Помилка оформлення замовлення')
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate('/cart')} className="text-gray-500 hover:text-gray-700 text-sm">
            ← Назад до кошика
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Оформлення замовлення</h1>
        </div>

        <div className="grid grid-cols-3 gap-8">
          <div className="col-span-2 flex flex-col gap-6">

            {/* Контактні дані */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Контактні дані</h2>

              {!user && (
                <p className="text-xs text-gray-500 mb-4">
                  Вкажіть email — за ним ви зможете побачити статус замовлення, увійшовши в акаунт з цією поштою
                </p>
              )}

              <div className="flex flex-col gap-4">
                {!user && (
                  <div>
                    <label className="block text-sm text-gray-500 mb-1">Email</label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={e => setGuestEmail(e.target.value)}
                      placeholder="example@email.com"
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm text-gray-500 mb-1">Номер телефону</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    placeholder="+380XXXXXXXXX"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Потрібен для зв'язку щодо замовлення та доставки
                  </p>
                </div>
              </div>
            </div>

            {/* Доставка */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Доставка</h2>
              <div className="flex flex-col gap-4">

                {/* Нова Пошта */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-gray-700">Нова Пошта</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {DELIVERY_OPTIONS.filter(o => o.service === 'Нова Пошта').map(option => (
                      <label
                        key={option.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          deliveryOption.id === option.id
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="delivery"
                          checked={deliveryOption.id === option.id}
                          onChange={() => setDeliveryOption(option)}
                          className="accent-purple-600"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-800">{option.label}</p>
                          <p className="text-xs text-gray-400">Згідно тарифам Нової Пошти</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Укрпошта */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-gray-700">Укрпошта</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {DELIVERY_OPTIONS.filter(o => o.service === 'Укрпошта').map(option => (
                      <label
                        key={option.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          deliveryOption.id === option.id
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="delivery"
                          checked={deliveryOption.id === option.id}
                          onChange={() => setDeliveryOption(option)}
                          className="accent-purple-600"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-800">{option.label}</p>
                          <p className="text-xs text-gray-400">Згідно тарифам Укрпошти</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Місто */}
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Місто</label>
                  <input
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="Наприклад: Житомир"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Відділення або адреса */}
                <div>
                  <label className="block text-sm text-gray-500 mb-1">
                    {deliveryOption.courier
                    ? 'Адреса доставки'
                    : deliveryOption.id.includes('postamat')
                    ? 'Номер поштомату'
                    : 'Номер відділення'
                    }
                  </label>
                  <input
                    value={branchOrAddress}
                    onChange={e => setBranchOrAddress(e.target.value)}
                    placeholder={
                      deliveryOption.courier
                        ? 'Наприклад: вул. Шевченка 15, кв. 3'
                        : deliveryOption.id.includes('postamat')
                          ? 'Наприклад: NP000123'
                          : 'Наприклад: №5'
                    }
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
            </div>

            {/* Список замовлень */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Замовлення</h2>
              <div className="flex flex-col gap-4">
                {items.map(item => (
                  <div key={item.id} className="flex items-center justify-between py-3 border-b last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                        {item.type === 'CATALOG' ? '🖨️' : '📦'}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800 text-sm">
                          {item.type === 'CATALOG'
                            ? (item as CatalogCartItem).name
                            : (item as CustomCartItem).originalName
                          }
                        </p>
                        <p className="text-xs text-gray-500">
                          {item.type === 'CATALOG' ? 'Каталог' : 'Кастомне'} • {item.quantity} шт
                        </p>
                        {item.type === 'CUSTOM' && (
                          <p className="text-xs text-gray-400">
                            {(item as CustomCartItem).material} •
                            {(item as CustomCartItem).infill}% •
                            {formatTime((item as CustomCartItem).sliceData.estimated_time_minutes)}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="font-bold text-gray-800">{item.price * item.quantity} грн</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Права частина */}
          <div>
            <div className="bg-white rounded-2xl shadow-sm p-6 sticky top-4">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Підсумок</h2>

              <div className="flex flex-col gap-2 text-sm mb-4">
                <div className="flex justify-between">
                  <span className="text-gray-500">Товарів</span>
                  <span>{items.length} позицій</span>
                </div>
                <div className="flex justify-between font-bold text-lg border-t pt-3 mt-2">
                  <span>Разом</span>
                  <span className="text-purple-600">{total} грн</span>
                </div>
              </div>

              {paymentInfo.requiresDeposit ? (
                <div className="bg-purple-50 rounded-xl p-3 mb-4 text-sm">
                  <p className="font-medium text-purple-800 mb-2">Оплата частинами:</p>
                  <div className="flex justify-between text-purple-700 mb-1">
                    <span>Зараз (передоплата)</span>
                    <span className="font-bold">{paymentInfo.depositAmount} грн</span>
                  </div>
                  <div className="flex justify-between text-purple-600">
                    <span>Після виготовлення</span>
                    <span>{paymentInfo.remainingAmount} грн</span>
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 rounded-xl p-3 mb-4 text-sm text-green-700">
                  ✅ Повна оплата при оформленні
                </div>
              )}

              {error && (
                <p className="text-red-500 text-sm mb-4">{error}</p>
              )}
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50"
              >
                {loading ? 'Оформлення...' : paymentInfo.requiresDeposit
                  ? `Оплатити ${paymentInfo.depositAmount} грн →`
                  : `Оплатити ${total} грн →`
                }
              </button>

              <p className="text-xs text-gray-400 text-center mt-3">
                Після оформлення менеджер підтвердить замовлення
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CheckoutPage