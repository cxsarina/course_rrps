import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { orderApi, userApi } from '../../api/auth.api'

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
  printerId: string | null
  operatorId: string | null 
  customDetails: {
    fileName: string
    material: string
    infill: number
    estimatedWeight: number | null
    estimatedTime: number | null
    materialCost: number | null
    timeCost: number | null
    complexityFee: number | null
    quantity: number 
    markupAmount: number | null
    priceBreakdown: Record<string, number> | null
    filaments: Array<{
      filament: {
        name: string
        color: string
        filamentType: { material: string }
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

interface Order {
  id: string
  status: string
  totalPrice: number
  deliveryAddress: string
  createdAt: string
  user: {
    firstName: string
    lastName: string
    email: string
    phone: string | null
  } | null
  orders: OrderItem[]
  payments: Payment[]
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Очікує підтвердження',
  CONFIRMED: 'Підтверджено',
  IN_PROGRESS: 'Виконується',
  QUEUED: 'У черзі',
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

const OrdersManagementPage = () => {
  const { user } = useAuthStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [filter, setFilter] = useState('ALL')
  const [updating, setUpdating] = useState<string | null>(null)
  const [success, setSuccess] = useState('')
  const [operators, setOperators] = useState<Array<{id: string, firstName: string, lastName: string}>>([])
  const [cancelReason, setCancelReason] = useState('')
  const [showCancelModal, setShowCancelModal] = useState<string | null>(null)

  const fetchOrders = async () => {
  try {
    const res = await orderApi.getAll()
    setOrders(res.data)
    return res.data
  } catch {
    console.error('Помилка завантаження замовлень')
  } finally {
    setLoading(false)
  }
  }

  useEffect(() => {
    fetchOrders()
  }, [])

  useEffect(() => {
  const fetchOperators = async () => {
    try {
      const res = await userApi.getAllUsers()
      interface UserBasic {
      id: string
      firstName: string
      lastName: string
      role: string
      }
      setOperators(res.data.filter((u: UserBasic) => u.role === 'OPERATOR'))
    } catch {
      console.error('Помилка завантаження операторів')
    }
  }
  if (user?.role === 'ADMIN' || user?.role === 'MANAGER') {
    fetchOperators()
  }
  }, [user])

  const handleStatusUpdate = async (orderId: string, status: string, reason?: string) => {
  setUpdating(orderId)
  try {
    await orderApi.updateGroupStatus(orderId, {
      status,
      ...(reason && { cancelReason: reason })
    })
    setSuccess('Статус оновлено!')
    setTimeout(() => setSuccess(''), 3000)
    const updated = await fetchOrders()
    if (updated && selectedOrder?.id === orderId) {
      const refreshed = updated.find((o: Order) => o.id === orderId)
      if (refreshed) setSelectedOrder(refreshed)
    }
  } catch {
    console.error('Помилка оновлення статусу')
  } finally {
    setUpdating(null)
  }
  }
  
  const handleItemStatusUpdate = async (orderId: string, status: string) => {
  setUpdating(orderId)
  try {
    await orderApi.updateItemStatus(orderId, { status })
    setSuccess('Статус позиції оновлено!')
    setTimeout(() => setSuccess(''), 3000)
    const updated = await fetchOrders()
    if (updated && selectedOrder) {
      const refreshed = updated.find((o: Order) => o.id === selectedOrder.id)
      if (refreshed) setSelectedOrder(refreshed)
    }
  } catch {
    console.error('Помилка оновлення статусу')
  } finally {
    setUpdating(null)
  }
  }
  const formatTime = (minutes: number | null) => {
    if (!minutes) return '—'
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const filteredOrders = filter === 'ALL'
    ? orders
    : orders.filter(o => o.status === filter)

  const getNextGroupStatuses = (current: string) => {
  const flow: Record<string, string[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
    IN_PROGRESS: ['READY'],
    READY: ['SHIPPED'],
    SHIPPED: ['DELIVERED'],
  }
  return flow[current] || []
}

const getNextItemStatuses = (current: string) => {
  const flow: Record<string, string[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['QUEUED', 'CANCELLED'],
    QUEUED: ['PRINTING'],
    PRINTING: ['READY'],
    READY: ['SHIPPED'],
    SHIPPED: ['DELIVERED'],
  }
  return flow[current] || []
}

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-7xl mx-auto">

        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Замовлення
            <span className="ml-3 text-lg font-normal text-gray-500">
              ({orders.length})
            </span>
          </h1>
        </div>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">
            {success} ✓
          </div>
        )}

        {/* Фільтри */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {['ALL', 'PENDING', 'CONFIRMED', 'QUEUED', 'PRINTING', 'READY', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                filter === s
                  ? 'bg-purple-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
              }`}
            >
              {s === 'ALL' ? 'Всі' : STATUS_LABELS[s]}
              {s !== 'ALL' && (
                <span className="ml-1 text-xs opacity-70">
                  ({orders.filter(o => o.status === s).length})
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-6">
          {/* Список замовлень */}
          <div className="col-span-2 flex flex-col gap-3">
            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center text-gray-400">
                Замовлень немає
              </div>
            ) : (
              filteredOrders.map(order => (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className={`bg-white rounded-2xl shadow-sm p-4 cursor-pointer transition-all hover:shadow-md ${
                    selectedOrder?.id === order.id ? 'ring-2 ring-purple-500' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-bold text-gray-800 text-sm">
                        #{order.id.slice(-8).toUpperCase()}
                      </p>
                      <p className="text-xs text-gray-500">
                        {order.user
                          ? `${order.user.firstName} ${order.user.lastName}`
                          : 'Гість'
                        }
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
                      {STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        {order.orders?.some((o: {orderType: string}) => o.orderType === 'CUSTOM') && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">Кастомне</span>
                        )}
                        {order.orders?.some((o: {orderType: string}) => o.orderType === 'CATALOG') && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">Каталог</span>
                         )}
                      </div>
                      <span className="text-xs text-gray-400">
                        {new Date(order.createdAt).toLocaleDateString('uk-UA')}
                      </span>
                    </div>
                    <p className="font-bold text-purple-600">{order.totalPrice} грн</p>
                  </div>

                  {/* Статус оплати */}
                  <div className="mt-2">
                    {order.payments.map(p => (
                      <span key={p.id} className={`text-xs px-2 py-0.5 rounded-full mr-1 ${
                        p.status === 'SUCCESS' ? 'bg-green-100 text-green-700' :
                        p.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {p.type === 'DEPOSIT' ? 'Передоплата' : 'Оплата'}: {p.amount} грн —
                        {p.status === 'SUCCESS' ? ' ✓ Сплачено' :
                         p.status === 'PENDING' ? ' Очікує' : ' Помилка'}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Деталі замовлення */}
          <div className="col-span-3">
            {selectedOrder ? (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">
                      Замовлення #{selectedOrder.id.slice(-8).toUpperCase()}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {new Date(selectedOrder.createdAt).toLocaleString('uk-UA')}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLORS[selectedOrder.status]}`}>
                    {STATUS_LABELS[selectedOrder.status]}
                  </span>
                </div>

                {/* Клієнт */}
                {selectedOrder.user && (
                  <div className="bg-gray-50 rounded-xl p-4 mb-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">Клієнт</h3>
                    <p className="text-sm text-gray-800">
                      {selectedOrder.user.firstName} {selectedOrder.user.lastName}
                    </p>
                    <p className="text-sm text-gray-500">{selectedOrder.user.email}</p>
                    {selectedOrder.user.phone && (
                      <p className="text-sm text-gray-500">{selectedOrder.user.phone}</p>
                    )}
                  </div>
                )}

                {/* Призначення оператора */}
                {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
                  <div className="bg-gray-50 rounded-xl p-4 mb-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">Призначити оператора</h3>
                    {operators.length === 0 ? (
                      <p className="text-sm text-gray-400">Немає доступних операторів</p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {selectedOrder.orders?.map((order: OrderItem) => {
                          let itemNameLabel = 'Невідомий товар'
                          if (order.orderType === 'CUSTOM' && order.customDetails) {
                            itemNameLabel = order.customDetails.fileName
                          } else if (order.orderType === 'CATALOG' && order.catalogDetails && order.catalogDetails.items.length > 0) {
                            itemNameLabel = order.catalogDetails.items[0].catalogItem.name
                          }

                          return (
                            <div key={order.id} className="flex items-center gap-3">
                              <span className="text-xs font-medium text-gray-600 w-32 truncate" title={itemNameLabel}>
                                {itemNameLabel}
                              </span>
                              <select
                                defaultValue={order.operatorId || ''}
                                onChange={async (e) => {
                                  if (e.target.value) {
                                    await orderApi.updateItemStatus(order.id, { operatorId: e.target.value })
                                    setSuccess('Оператора призначено!')
                                    setTimeout(() => setSuccess(''), 3000)
                                    fetchOrders()
                                  }
                                }}
                                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                              >
                                <option value="">Оберіть оператора</option>
                                {operators.map(op => (
                                  <option key={op.id} value={op.id}>
                                    {op.firstName} {op.lastName}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Доставка */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-1">Доставка</h3>
                  <p className="text-sm text-gray-800">{selectedOrder.deliveryAddress}</p>
                </div>

                {/* Позиції замовлення */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Позиції замовлення</h3>
                  <div className="flex flex-col gap-3">
                    {selectedOrder.orders?.map((order: OrderItem) => (
                      <div key={order.id} className="bg-white rounded-xl p-3 border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              order.orderType === 'CUSTOM'
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}>
                              {order.orderType === 'CUSTOM' ? 'Кастомне' : 'Каталог'}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[order.status]}`}>
                              {STATUS_LABELS[order.status]}
                            </span>
                          </div>
                          <span className="font-bold text-sm text-purple-600">{order.totalPrice} грн</span>
                        </div>

                        {order.customDetails && (
                          <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                            <div><span className="text-gray-400">Файл: </span>{order.customDetails.fileName}</div>
                            <div><span className="text-gray-400">Кількість: </span>{order.customDetails.quantity} шт</div>
                            <div><span className="text-gray-400">Матеріал: </span>{order.customDetails.material} • {order.customDetails.infill}%</div>
                            <div><span className="text-gray-400">Вага: </span>{order.customDetails.estimatedWeight ? `${order.customDetails.estimatedWeight}г` : '—'}</div>
                            <div><span className="text-gray-400">Час: </span>{formatTime(order.customDetails.estimatedTime)}</div>
                            {order.customDetails.filaments?.[0] && (
                              <div className="flex items-center gap-1">
                                <span className="text-gray-400">Колір: </span>
                                <div className="w-3 h-3 rounded-full border border-gray-200" style={{ backgroundColor: order.customDetails.filaments[0].filament.color }} />
                                <span>{order.customDetails.filaments[0].filament.name}</span>
                              </div>
                            )}
                          </div>
                        )}
                        {order.catalogDetails && (
                          <div className="flex flex-col gap-1 text-xs">
                            {order.catalogDetails.items.map((item: {
                              catalogItem: { name: string }
                              quantity: number
                              itemPrice: number
                            }, i: number) => (
                              <div key={i} className="flex justify-between">
                                <span>{item.catalogItem.name} × {item.quantity}</span>
                                <span>{item.itemPrice * item.quantity} грн</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Зміна статусу окремої позиції */}
                        {user?.role === 'ADMIN' || user?.role === 'MANAGER' ? (
                          <div className="flex gap-2 mt-2">
                            {getNextItemStatuses(order.status).map((status: string) => (
                              <button
                                key={status}
                                onClick={() => handleItemStatusUpdate(order.id, status)}
                                disabled={updating === order.id}
                                className={`flex-1 py-1 rounded-lg text-xs font-medium ${
                                  status === 'CANCELLED'
                                    ? 'border border-red-300 text-red-600 hover:bg-red-50'
                                    : 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                                }`}
                              >
                                {STATUS_LABELS[status]}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Оплата */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">Оплата</h3>
                  {selectedOrder.payments.map(p => (
                    <div key={p.id} className="flex justify-between text-sm">
                      <span className="text-gray-500">
                        {p.type === 'DEPOSIT' ? 'Передоплата' : 'Повна оплата'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{p.amount} грн</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          p.status === 'SUCCESS' ? 'bg-green-100 text-green-700' :
                          p.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {p.status === 'SUCCESS' ? 'Сплачено' :
                           p.status === 'PENDING' ? 'Очікує' : 'Помилка'}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold mt-2 pt-2 border-t">
                    <span>Загальна сума</span>
                    <span className="text-purple-600">{selectedOrder.totalPrice} грн</span>
                  </div>
                </div>

                {/* Дії — зміна статусу */}
               {getNextGroupStatuses(selectedOrder.status).length > 0 && (
                <div className="flex gap-3">
                  {getNextGroupStatuses(selectedOrder.status).map(status => (
                    status === 'CANCELLED' ? (
                      <button
                        key={status}
                        onClick={() => setShowCancelModal(selectedOrder.id)}
                        className="flex-1 py-2 rounded-lg text-sm font-medium border border-red-300 text-red-600 hover:bg-red-50"
                      >
                        Скасувати
                      </button>
                    ) : (
                      <button
                        key={status}
                        onClick={() => handleStatusUpdate(selectedOrder.id, status)}
                        disabled={updating === selectedOrder.id}
                        className="flex-1 py-2 rounded-lg text-sm font-medium bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
                      >
                        {updating === selectedOrder.id ? '...' : STATUS_LABELS[status]}
                      </button>
                    )
                  ))}
                </div>
              )}

              {/* Модальне вікно скасування */}
              {showCancelModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                  <div className="bg-white rounded-2xl p-6 w-full max-w-md">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">Причина скасування</h3>
                    <textarea
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      placeholder="Вкажіть причину скасування замовлення..."
                      rows={4}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 mb-4"
                    />
                    <div className="flex gap-3">
                      <button
                        onClick={async () => {
                          await handleStatusUpdate(showCancelModal, 'CANCELLED', cancelReason)
                          setShowCancelModal(null)
                          setCancelReason('')
                        }}
                        className="flex-1 bg-red-600 text-white py-2 rounded-lg hover:bg-red-700"
                      >
                        Скасувати замовлення
                      </button>
                      <button
                        onClick={() => { setShowCancelModal(null); setCancelReason('') }}
                        className="flex-1 border border-gray-300 py-2 rounded-lg hover:bg-gray-50"
                      >
                        Назад
                      </button>
                    </div>
                  </div>
                </div>
              )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm p-16 text-center text-gray-400">
                <p className="text-4xl mb-4">📋</p>
                <p>Оберіть замовлення зі списку</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default OrdersManagementPage