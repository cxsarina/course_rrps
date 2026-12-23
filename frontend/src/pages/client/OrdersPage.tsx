import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
      filament: {
        name: string
        color: string
      }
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
  createdAt: string
  orders: OrderItem[]
  payments: Payment[]
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Очікує підтвердження',
  CONFIRMED: 'Підтверджено',
  IN_PROGRESS: 'В процесі',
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

const STATUS_ICONS: Record<string, string> = {
  PENDING: '⏳',
  CONFIRMED: '✅',
  IN_PROGRESS: '⚙️',
  QUEUED: '📋',
  PRINTING: '🖨️',
  READY: '📦',
  SHIPPED: '🚚',
  DELIVERED: '🎉',
  CANCELLED: '❌',
}

const OrdersPage = () => {
  const navigate = useNavigate()
  const [orderGroups, setOrderGroups] = useState<OrderGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'active' | 'all'>('active')

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await orderApi.getMyOrders()
        setOrderGroups(res.data)
      } catch {
        console.error('Помилка завантаження замовлень')
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [])

  const formatTime = (minutes: number | null) => {
    if (!minutes) return '—'
    const h = Math.floor(minutes / 60)
    const m = Math.floor(minutes % 60)
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const activeStatuses = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'READY', 'SHIPPED']
  const filteredOrders = filter === 'active'
    ? orderGroups.filter(o => activeStatuses.includes(o.status))
    : orderGroups

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Мої замовлення</h1>
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('active')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filter === 'active' ? 'bg-purple-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Активні ({orderGroups.filter(o => activeStatuses.includes(o.status)).length})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                filter === 'all' ? 'bg-purple-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Всі ({orderGroups.length})
            </button>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
            <p className="text-4xl mb-4">📋</p>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              {filter === 'active' ? 'Немає активних замовлень' : 'Замовлень ще немає'}
            </h2>
            <p className="text-gray-500 mb-6">
              {filter === 'active' ? 'Всі замовлення виконано або скасовано!' : 'Зробіть своє перше замовлення'}
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => navigate('/catalog')}
                className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700"
              >
                Перейти до каталогу
              </button>
              <button
                onClick={() => navigate('/custom-order')}
                className="border border-purple-600 text-purple-600 px-6 py-3 rounded-lg hover:bg-purple-50"
              >
                Замовити свою модель
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {filteredOrders.map(group => (
              <div 
                key={group.id} 
                className="bg-white rounded-2xl shadow-sm p-6 cursor-pointer hover:shadow-md transition-shadow border border-transparent hover:border-purple-100"
                onClick={() => navigate(`/orders/${group.id}`)}
              >
                {/* Заголовок групи */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 pb-4 border-b border-gray-100 gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-bold text-gray-800 text-lg">
                        Замовлення #{group.id.slice(-8).toUpperCase()}
                      </p>
                    </div>
                    <p className="text-sm text-gray-500">
                      Створено: {new Date(group.createdAt).toLocaleDateString('uk-UA', {
                        day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-2">
                    <span className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap ${STATUS_COLORS[group.status]}`}>
                      {STATUS_ICONS[group.status]} {STATUS_LABELS[group.status]}
                    </span>
                    <span className="font-bold text-lg text-gray-800">
                      {group.totalPrice} грн
                    </span>
                  </div>
                </div>

                {/* Позиції всередині замовлення */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Позиції:</h4>
                  {group.orders.map(order => {
                    const itemStatus = group.status === 'CANCELLED' ? 'CANCELLED' : order.status;
                    return (
                    <div key={order.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-gray-50 p-3 rounded-xl gap-3 border border-gray-100">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wide ${
                            order.orderType === 'CUSTOM' ? 'bg-purple-100 text-purple-700' : 'bg-gray-200 text-gray-600'
                          }`}>
                            {order.orderType === 'CUSTOM' ? 'Кастомне' : 'Каталог'}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wide ${STATUS_COLORS[itemStatus]}`}>
                            {STATUS_LABELS[itemStatus]}
                          </span>
                        </div>
                        
                        {order.customDetails && (
                          <div>
                            <p className="font-medium text-gray-800 text-sm truncate">{order.customDetails.fileName}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {order.customDetails.material} • {order.customDetails.infill}% 
                              {order.customDetails.estimatedWeight ? ` • ~${order.customDetails.estimatedWeight}г` : ''}
                              {order.customDetails.estimatedTime ? ` • ~${formatTime(order.customDetails.estimatedTime)}` : ''}
                              {order.customDetails.filaments?.[0] && ` • ${order.customDetails.filaments[0].filament.color}`}
                            </p>
                          </div>
                        )}

                        {order.catalogDetails && (
                          <div className="flex flex-col">
                            {order.catalogDetails.items.map((item, idx) => (
                              <p key={idx} className="font-medium text-gray-800 text-sm">
                                {item.catalogItem.name} <span className="text-gray-500 font-normal">× {item.quantity} шт</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="font-medium text-purple-600 text-sm whitespace-nowrap bg-white px-3 py-1 rounded-lg border border-gray-100 self-start sm:self-center">
                        {order.totalPrice} грн
                      </div>
                    </div>
                  )})}
                </div>

                {/* Трекінг */}
                {group.trackingNumber && (
                  <div className="mt-4 bg-purple-50 rounded-xl p-3 text-sm flex items-center justify-between border border-purple-100">
                    <div>
                      <span className="text-purple-600 font-medium">🚚 Номер відстеження: </span>
                      <span className="font-bold text-purple-800">{group.trackingNumber}</span>
                    </div>
                    <span className="text-xs text-purple-500">({group.deliveryService || 'Не вказано'})</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default OrdersPage