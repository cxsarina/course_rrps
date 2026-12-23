import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../../store/cartStore'
import type { CatalogCartItem, CustomCartItem } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'

const CartPage = () => {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { getItems, removeItem, updateQuantity, clearCart, getTotalPrice } = useCartStore()
  const items = getItems(user?.id || null)
  const total = getTotalPrice(user?.id || null)

  const MIN_ORDER = 150
 
  const canOrder = total >= MIN_ORDER

  const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const getPaymentInfo = () => {
    if (total <= 200) {
      return { requiresDeposit: false, depositAmount: total, remainingAmount: 0 }
    }
    const deposit = Math.round(total * 0.5)
    return { requiresDeposit: true, depositAmount: deposit, remainingAmount: total - deposit }
  }

  const paymentInfo = getPaymentInfo()

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🛒</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Кошик порожній</h2>
          <p className="text-gray-500 mb-6">Додайте товари з каталогу або замовте свою модель</p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => navigate('/catalog')}
              className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700"
            >
              Перейти до каталогу
            </button>
            {user && (
              <button
                onClick={() => navigate('/custom-order')}
                className="border border-purple-600 text-purple-600 px-6 py-3 rounded-lg hover:bg-purple-50"
              >
                Замовити свою модель
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Кошик
            <span className="ml-3 text-lg font-normal text-gray-500">
              ({items.length} позицій)
            </span>
          </h1>
          <button
            onClick={() => clearCart(user?.id || null)}
            className="text-red-500 hover:text-red-700 text-sm"
          >
            Очистити кошик
          </button>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Список товарів */}
          <div className="col-span-2 flex flex-col gap-4">
            {items.map(item => (
              <div key={item.id} className="bg-white rounded-2xl shadow-sm p-6">
                {item.type === 'CATALOG' ? (
                  <CatalogItemCard
                    item={item as CatalogCartItem}
                    onRemove={() => removeItem(item.id, user?.id || null)}
                    onUpdateQuantity={(q) => updateQuantity(item.id, q, user?.id || null)}
                  />
                ) : (
                  <CustomItemCard
                    item={item as CustomCartItem}
                    onRemove={() => removeItem(item.id, user?.id || null)}
                    onUpdateQuantity={(q) => updateQuantity(item.id, q, user?.id || null)}
                    formatTime={formatTime}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Підсумок */}
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm p-6 sticky top-4">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Підсумок</h2>

              <div className="flex flex-col gap-2 text-sm mb-4">
                {items.map(item => (
                  <div key={item.id} className="flex justify-between">
                    <span className="text-gray-500 truncate max-w-32">
                      {item.type === 'CATALOG'
                        ? (item as CatalogCartItem).name
                        : (item as CustomCartItem).originalName
                      }
                    </span>
                    <span className="font-medium">
                      {item.price * item.quantity} грн
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t pt-4 mb-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Разом</span>
                  <span className="text-purple-600">{total} грн</span>
                </div>
              </div>

              {/* Інформація про оплату */}
              {paymentInfo.requiresDeposit ? (
                <div className="bg-purple-50 rounded-xl p-3 mb-4 text-sm">
                  <p className="font-medium text-purple-800 mb-1">Оплата частинами:</p>
                  <div className="flex justify-between text-purple-700">
                    <span>Передоплата зараз</span>
                    <span className="font-bold">{paymentInfo.depositAmount} грн</span>
                  </div>
                  <div className="flex justify-between text-purple-700">
                    <span>Після виготовлення</span>
                    <span>{paymentInfo.remainingAmount} грн</span>
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 rounded-xl p-3 mb-4 text-sm">
                  <p className="text-green-700">Оплата повністю при оформленні</p>
                </div>
              )}

              {!canOrder && (
                <div className="bg-yellow-50 rounded-xl p-3 mb-4 text-sm text-yellow-700">
                  ⚠️ Мінімальна сума замовлення {MIN_ORDER} грн
                  <br />
                  Додайте ще на {MIN_ORDER - total} грн
                </div>
              )}

              <button
                onClick={() => navigate('/checkout')}
                disabled={!canOrder}
                className="w-full bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Оформити замовлення →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Картка товару з каталогу
const CatalogItemCard = ({
  item,
  onRemove,
  onUpdateQuantity
}: {
  item: CatalogCartItem
  onRemove: () => void
  onUpdateQuantity: (q: number) => void
}) => (
  <div className="flex items-center gap-4">
    {item.imageUrl ? (
      <img src={item.imageUrl} alt={item.name} className="w-20 h-20 object-cover rounded-xl" />
    ) : (
      <div className="w-20 h-20 bg-gray-100 rounded-xl flex items-center justify-center text-2xl">
        🖨️
      </div>
    )}
    <div className="flex-1">
      <h3 className="font-bold text-gray-800">{item.name}</h3>
      <p className="text-sm text-gray-500">{item.material}</p>
      {item.color && (
        <div className="flex items-center gap-1 mt-1">
          <div className="w-3 h-3 rounded-full border border-gray-200" style={{ backgroundColor: item.color }} />
          <span className="text-xs text-gray-400">Колір</span>
        </div>
      )}
    </div>
    <div className="flex items-center gap-3">
      <button onClick={() => onUpdateQuantity(item.quantity - 1)} className="w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-50">−</button>
      <span className="w-6 text-center font-medium">{item.quantity}</span>
      <button onClick={() => onUpdateQuantity(item.quantity + 1)} className="w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-50">+</button>
    </div>
    <div className="text-right">
      <p className="font-bold text-gray-800">{item.price * item.quantity} грн</p>
      <button onClick={onRemove} className="text-red-400 hover:text-red-600 text-xs mt-1">видалити</button>
    </div>
  </div>
)

// Картка кастомного замовлення
const CustomItemCard = ({
  item,
  onRemove,
  onUpdateQuantity,
  formatTime,
}: {
  item: CustomCartItem
  onRemove: () => void
  onUpdateQuantity: (q: number) => void
  formatTime: (m: number) => string
}) => (
  <div>
    <div className="flex items-start justify-between mb-3">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-xl">
          📦
        </div>
        <div>
          <h3 className="font-bold text-gray-800">{item.originalName}</h3>
          <p className="text-xs text-gray-500">Кастомне замовлення</p>
        </div>
      </div>
      <button onClick={onRemove} className="text-red-400 hover:text-red-600 text-xs">видалити</button>
    </div>

    <div className="grid grid-cols-3 gap-2 text-xs text-gray-500 mb-3">
      <div>
        <span className="block text-gray-400">Матеріал</span>
        <span className="font-medium text-gray-700">{item.material}</span>
      </div>
      <div>
        <span className="block text-gray-400">Заповнення</span>
        <span className="font-medium text-gray-700">{item.infill}%</span>
      </div>
      <div>
        <span className="block text-gray-400">Час друку</span>
        <span className="font-medium text-gray-700">
          {formatTime(item.sliceData.estimated_time_minutes)}
        </span>
      </div>
      <div>
        <span className="block text-gray-400">Вага</span>
        <span className="font-medium text-gray-700">{item.sliceData.filament_used_g}г</span>
      </div>
      <div>
        <span className="block text-gray-400">Колір</span>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full border border-gray-200" style={{ backgroundColor: item.filamentColor }} />
          <span className="font-medium text-gray-700">{item.filamentName}</span>
        </div>
      </div>
    </div>

    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button onClick={() => onUpdateQuantity(item.quantity - 1)} className="w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-50">−</button>
        <span className="w-6 text-center font-medium">{item.quantity}</span>
        <button onClick={() => onUpdateQuantity(item.quantity + 1)} className="w-7 h-7 rounded-full border border-gray-300 hover:bg-gray-50">+</button>
      </div>
      <p className="font-bold text-gray-800">{item.price * item.quantity} грн</p>
    </div>
  </div>
)

export default CartPage