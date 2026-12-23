import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { orderApi } from '../../api/auth.api'

interface Payment {
  id: string
  amount: number
  type: string
  status: string
}

interface OrderItem {
  id: string
  orderType: 'CATALOG' | 'CUSTOM'
  status: string
  totalPrice: number
  customDetails: {
    fileName: string
    material: string
    infill: number
    estimatedWeight: number | null
    estimatedTime: number | null
    filaments: Array<{
      filament: { name: string; color: string }
    }>
  } | null
  catalogDetails: {
    items: Array<{
      quantity: number
      itemPrice: number
      catalogItem: { name: string }
    }>
  } | null
}

interface OrderGroup {
  id: string
  status: string
  totalPrice: number
  deliveryAddress: string
  deliveryService: string | null
  trackingNumber: string | null
  cancelReason: string | null
  createdAt: string
  orders: OrderItem[]
  payments: Payment[]
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Очікує підтвердження',
  CONFIRMED: 'Підтверджено',
  IN_PROGRESS: 'Виконується',
  READY: 'Готово',
  SHIPPED: 'Відправлено',
  DELIVERED: 'Доставлено',
  CANCELLED: 'Скасовано',
}

const ITEM_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Очікує',
  CONFIRMED: 'Підтверджено',
  QUEUED: 'У черзі на друк',
  PRINTING: 'Друкується',
  READY: 'Готово',
  SHIPPED: 'Відправлено',
  DELIVERED: 'Доставлено',
  CANCELLED: 'Скасовано',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-700',
  QUEUED: 'bg-purple-100 text-purple-700',
  PRINTING: 'bg-indigo-100 text-indigo-700',
  READY: 'bg-green-100 text-green-700',
  SHIPPED: 'bg-teal-100 text-teal-700',
  DELIVERED: 'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

// Порядок статусів для прогрес-бару
const PROGRESS_STEPS = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'READY', 'SHIPPED', 'DELIVERED']

const OrderDetailPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [order, setOrder] = useState<OrderGroup | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await orderApi.getMyOrders()
        const found = res.data.find((o: OrderGroup) => o.id === id)
        setOrder(found || null)
      } catch {
        console.error('Помилка завантаження замовлення')
      } finally {
        setLoading(false)
      }
    }
    fetchOrder()
  }, [id])

  const formatTime = (minutes: number | null) => {
    if (!minutes) return '—'
    const h = Math.floor(minutes / 60)
    const m = Math.floor(minutes % 60)
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  if (!order) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <p className="text-6xl mb-4">🔍</p>
      <h2 className="text-2xl font-bold text-gray-800 mb-2">Замовлення не знайдено</h2>
      <button onClick={() => navigate('/orders')} className="text-blue-600 hover:underline mt-4">
        Повернутися до списку замовлень
      </button>
    </div>
  )

  const currentStepIndex = PROGRESS_STEPS.indexOf(order.status)

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-4xl mx-auto">
        
        {/* Шапка */}
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate('/orders')} className="text-gray-500 hover:text-gray-700 text-sm font-medium">
            ← Назад до списку
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-8 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">
                Замовлення #{order.id.slice(-8).toUpperCase()}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Від {new Date(order.createdAt).toLocaleString('uk-UA')}
              </p>
            </div>
            <span className={`px-4 py-2 rounded-xl font-medium ${STATUS_COLORS[order.status]} border border-current opacity-80 self-start md:self-auto`}>
              {STATUS_LABELS[order.status]}
            </span>
          </div>

          {/* Ідеально рівний візуальний прогрес */}
          {order.status !== 'CANCELLED' ? (
            <div className="mt-8 mb-20 px-2 sm:px-6">
              <div className="flex items-center w-full">
                {PROGRESS_STEPS.map((step, index) => {
                  const isCompleted = index <= currentStepIndex
                  const isCurrent = index === currentStepIndex
                  const isLast = index === PROGRESS_STEPS.length - 1

                  return (
                    <div key={step} className={`flex items-center ${isLast ? '' : 'flex-1'}`}>
                      {/* Блок з кружечком і текстом */}
                      <div className="relative flex flex-col items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold z-10 transition-colors duration-300 shadow-sm ${
                          isCompleted
                            ? 'bg-purple-600 text-white border-2 border-purple-600'
                            : 'bg-white text-gray-400 border-2 border-gray-200'
                        }`}>
                          {isCompleted ? '✓' : index + 1}
                        </div>

                        {/* Текст жорстко відцентрований під кружечком */}
                        <div className={`absolute top-10 left-1/2 -translate-x-1/2 w-20 sm:w-28 text-center text-[10px] sm:text-xs font-medium leading-tight ${
                          isCurrent ? 'text-purple-700' : isCompleted ? 'text-gray-700' : 'text-gray-400'
                        }`}>
                          {STATUS_LABELS[step]}
                        </div>
                      </div>

                      {/* З'єднувальна лінія між кроками (гнучка) */}
                      {!isLast && (
                        <div className="flex-1 h-1 mx-2 sm:mx-4 rounded-full bg-gray-100 relative overflow-hidden">
                          <div
                            className="absolute top-0 left-0 h-full bg-purple-600 transition-all duration-500"
                            style={{ width: index < currentStepIndex ? '100%' : '0%' }}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="bg-red-50 text-red-700 p-4 rounded-xl mb-8 flex flex-col gap-1">
              <p className="font-bold">Замовлення скасовано</p>
              {order.cancelReason && <p className="text-sm">Причина: {order.cancelReason}</p>}
            </div>
          )}

          {/* Доставка та оплата */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 mt-4">
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
                <span>📦</span> Доставка
              </h3>
              <p className="text-sm text-gray-700 font-medium mb-1">{order.deliveryService || 'Сервіс доставки'}</p>
              <p className="text-sm text-gray-500 leading-relaxed mb-3">{order.deliveryAddress}</p>
              
              {order.trackingNumber && (
                <div className="bg-blue-50 text-purple-700 px-3 py-2 rounded-lg text-sm flex items-center justify-between border border-blue-100">
                  <span className="font-medium">ТТН: {order.trackingNumber}</span>
                  <button 
                    onClick={() => navigator.clipboard.writeText(order.trackingNumber!)}
                    className="hover:text-purple-900"
                    title="Копіювати"
                  >
                    📋
                  </button>
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
                <span>💳</span> Оплата
              </h3>
              <div className="flex flex-col gap-2">
                {order.payments.map(p => (
                  <div key={p.id} className="flex justify-between items-center text-sm bg-white p-2.5 rounded-lg border border-gray-100 shadow-sm">
                    <div>
                      <span className="text-gray-600 font-medium block">
                        {p.type === 'DEPOSIT' ? 'Передоплата' : 'Повна оплата'}
                      </span>
                      <span className={`text-xs font-medium ${
                        p.status === 'SUCCESS' ? 'text-green-600' :
                        p.status === 'PENDING' ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {p.status === 'SUCCESS' ? 'Сплачено' :
                         p.status === 'PENDING' ? 'Очікує оплати' : 'Помилка'}
                      </span>
                    </div>
                    <span className="font-bold text-gray-800">{p.amount} грн</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Список позицій */}
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-4">Позиції замовлення</h3>
            <div className="flex flex-col gap-4">
              {order.orders.map(item => (
                <div key={item.id} className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row gap-4 justify-between bg-white shadow-[0_2px_8px_-4px_rgba(0,0,0,0.05)] hover:shadow-md transition-shadow">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${
                        item.orderType === 'CUSTOM' ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {item.orderType === 'CUSTOM' ? 'Кастомний друк' : 'З каталогу'}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${STATUS_COLORS[item.status]}`}>
                        {ITEM_STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    {item.customDetails && (
                      <div>
                        <p className="font-bold text-gray-800 mb-1">{item.customDetails.fileName}</p>
                        <p className="text-sm text-gray-500 mb-2">
                          Матеріал: <span className="font-medium text-gray-700">{item.customDetails.material}</span> • 
                          Заповнення: <span className="font-medium text-gray-700">{item.customDetails.infill}%</span>
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-400">
                          {item.customDetails.estimatedWeight && (
                            <span>Вага: <span className="text-gray-600">{item.customDetails.estimatedWeight}г</span></span>
                          )}
                          {item.customDetails.estimatedTime && (
                            <span>Час: <span className="text-gray-600">{formatTime(item.customDetails.estimatedTime)}</span></span>
                          )}
                          {item.customDetails.filaments?.[0] && (
                            <div className="flex items-center gap-1.5">
                              <span>Колір:</span>
                              <div className="w-2.5 h-2.5 rounded-full border border-gray-200" style={{ backgroundColor: item.customDetails.filaments[0].filament.color }} />
                              <span className="text-gray-600">{item.customDetails.filaments[0].filament.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {item.catalogDetails && (
                      <div className="flex flex-col gap-2">
                        {item.catalogDetails.items.map((ci, i) => (
                          <div key={i}>
                            <p className="font-bold text-gray-800">{ci.catalogItem.name}</p>
                            <p className="text-sm text-gray-500 mt-1">
                              Кількість: <span className="font-medium text-gray-700">{ci.quantity} шт</span>
                            </p>
                            <p className="text-sm text-gray-500 mt-0.5 flex gap-2 items-center">
                              <span>Ціна: <span className="font-medium text-gray-700">{ci.itemPrice} грн/шт</span></span>
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-end justify-end md:items-start md:mt-2">
                    <span className="font-bold text-lg text-purple-600">{item.totalPrice} грн</span>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-6 border-t pt-4 flex justify-between items-center">
              <span className="text-gray-500 font-medium">Разом до сплати</span>
              <span className="text-2xl font-black text-gray-800">{order.totalPrice} грн</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}

export default OrderDetailPage