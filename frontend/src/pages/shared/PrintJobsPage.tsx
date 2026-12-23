import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { orderApi } from '../../api/auth.api'

interface OrderItem {
  id: string
  orderType: 'CUSTOM' | 'CATALOG'
  status: string
  totalPrice: number
  operatorId: string | null
  printerId: string | null
  cancelReason: string | null
  customDetails: {
    fileName: string
    material: string
    infill: number
    estimatedWeight: number | null
    estimatedTime: number | null
    quantity: number  
    slicedFileUrl: string | null 
    filaments: Array<{
      filament: { name: string; color: string }
    }>
  } | null
  catalogDetails: {
    items: Array<{
      quantity: number
      itemPrice: number
      material: string 
      catalogItem: {
        name: string
        weight: number | null 
        printTime: number | null 
        slicedFiles?: Array<{ material: string; fileUrl: string }> 
      }
    }>
  } | null
}

interface OrderGroup {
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
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Очікує',
  CONFIRMED: 'Підтверджено',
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
  QUEUED: 'bg-purple-100 text-purple-700',
  PRINTING: 'bg-indigo-100 text-indigo-700',
  READY: 'bg-green-100 text-green-700',
  SHIPPED: 'bg-teal-100 text-teal-700',
  DELIVERED: 'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

const PrintJobsPage = () => {
  const { user } = useAuthStore()
  const [orderGroups, setOrderGroups] = useState<OrderGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [success, setSuccess] = useState('')
  const [filter, setFilter] = useState<'active' | 'all'>('active')

  const fetchOrders = async () => {
    try {
      const res = await orderApi.getAll()
      setOrderGroups(res.data)
    } catch {
      console.error('Помилка завантаження')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchOrders() }, [])

  const myItems = orderGroups.flatMap(group =>
    group.orders
      .filter(order => order.operatorId === user?.id)
      .map(order => ({ ...order, group }))
  )

  const activeStatuses = ['PENDING', 'CONFIRMED', 'QUEUED', 'PRINTING']
  const filteredItems = filter === 'active'
    ? myItems.filter(item => activeStatuses.includes(item.status))
    : myItems

  const handleStatusUpdate = async (orderId: string, status: string) => {
    setUpdating(orderId)
    try {
      await orderApi.updateItemStatus(orderId, { status })
      setSuccess('Статус оновлено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchOrders()
    } catch {
      console.error('Помилка')
    } finally {
      setUpdating(null)
    }
  }

  const getNextStatuses = (current: string) => {
    const flow: Record<string, string[]> = {
      CONFIRMED: ['QUEUED'],
      QUEUED: ['PRINTING'],
      PRINTING: ['READY'],
    }
    return flow[current] || []
  }

  const formatTime = (minutes: number | null | undefined) => {
    if (!minutes) return '—'
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const getDownloadUrl = (item: OrderItem): string | null => {
    if (item.orderType === 'CUSTOM') {
       console.log('DEBUG: Custom item details:', item.customDetails);
    }

    if (item.orderType === 'CUSTOM' && item.customDetails?.slicedFileUrl) {
      return item.customDetails.slicedFileUrl
    }
    if (item.orderType === 'CATALOG' && item.catalogDetails?.items[0]) {
      const firstCatItem = item.catalogDetails.items[0]
      const file = firstCatItem.catalogItem.slicedFiles?.find(
        f => f.material === firstCatItem.material
      )
      return file?.fileUrl || null
    }
    return null
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )
  console.log("Всі замовлення:", orderGroups);
  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Мої завдання
            <span className="ml-3 text-lg font-normal text-gray-500">
              ({myItems.length})
            </span>
          </h1>
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('active')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                filter === 'active' ? 'bg-purple-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Активні ({myItems.filter(o => activeStatuses.includes(o.status)).length})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                filter === 'all' ? 'bg-purple-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              Всі ({myItems.length})
            </button>
          </div>
        </div>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">
            {success} ✓
          </div>
        )}

        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
            <p className="text-4xl mb-4">🖨️</p>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              {filter === 'active' ? 'Немає активних завдань' : 'Завдань немає'}
            </h2>
            <p className="text-gray-500">
              {filter === 'active' ? 'Усі завдання виконані або ще не призначені.' : 'Менеджер ще не призначив вам завдань.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredItems.map(item => {
              const fileUrl = getDownloadUrl(item)

              return (
                <div key={item.id} className="bg-white rounded-2xl shadow-sm p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="font-bold text-gray-800 text-lg">
                          {item.orderType === 'CUSTOM' 
                            ? item.customDetails?.fileName 
                            : item.catalogDetails?.items[0]?.catalogItem.name}
                        </h3>
                        {/* Кнопка завантаження файлу */}
                        {fileUrl && (
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-3 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 border border-purple-100"
                            title="Завантажити G-Code / 3MF"
                          >
                             Файл друку
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          item.orderType === 'CUSTOM' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {item.orderType === 'CUSTOM' ? 'Кастом' : 'Каталог'}
                        </span>
                        <p className="text-sm text-gray-500 font-medium">
                          Замовлення #{item.group.id.slice(-8).toUpperCase()}
                        </p>
                      </div>
                      {item.group.user && (
                        <p className="text-xs text-gray-400 mt-1">
                          Клієнт: {item.group.user.firstName} {item.group.user.lastName}
                        </p>
                      )}
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-bold ${STATUS_COLORS[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>

                  {item.status === 'CANCELLED' && item.cancelReason && (
                    <div className="bg-red-50 rounded-xl p-4 mb-4 text-sm">
                      <span className="text-red-700 font-bold">Причина скасування: </span>
                      <span className="text-red-600">{item.cancelReason}</span>
                    </div>
                  )}

                  {item.orderType === 'CUSTOM' && item.customDetails && (
                    <div className="grid grid-cols-3 gap-4 bg-gray-50 rounded-xl p-4 mb-4 text-sm border border-gray-100">
                      <div>
                        <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Кількість</span>
                        <p className="font-medium mt-1">{item.customDetails.quantity} шт</p>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Матеріал</span>
                        <p className="font-medium mt-1">{item.customDetails.material} • {item.customDetails.infill}%</p>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Вага</span>
                        <p className="font-medium mt-1">
                          {item.customDetails.estimatedWeight ? `${item.customDetails.estimatedWeight}г` : '—'}
                        </p>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Час друку</span>
                        <p className="font-medium mt-1">{formatTime(item.customDetails.estimatedTime)}</p>
                      </div>
                      {item.customDetails.filaments?.[0] && (
                        <div className="col-span-3 border-t border-gray-200 pt-3 mt-1 flex items-center gap-2">
                          <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Колір:</span>
                          <div className="flex items-center gap-1.5">
                            <div
                              className="w-4 h-4 rounded-full border border-gray-300 shadow-inner"
                              style={{ backgroundColor: item.customDetails.filaments[0].filament.color }}
                            />
                            <p className="font-medium text-sm">{item.customDetails.filaments[0].filament.name}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {item.orderType === 'CATALOG' && item.catalogDetails && (
                    <div className="flex flex-col gap-3 mb-4">
                      {item.catalogDetails.items.map((catItem, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-xl p-4 text-sm border border-gray-100">
                          <div className="flex justify-between font-bold text-gray-800 border-b border-gray-200 pb-2 mb-3">
                            <span>{catItem.catalogItem.name}</span>
                            <span className="text-purple-600 bg-purple-50 px-2 py-0.5 rounded-md">{catItem.quantity} шт.</span>
                          </div>
                          <div className="grid grid-cols-3 gap-4">
                            <div>
                              <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Матеріал</span>
                              <p className="font-medium mt-1">{catItem.material}</p>
                            </div>
                            <div>
                              <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Вага (1 шт)</span>
                              <p className="font-medium mt-1">
                                {catItem.catalogItem.weight ? `${catItem.catalogItem.weight}г` : '—'}
                              </p>
                            </div>
                            <div>
                              <span className="text-gray-400 text-xs uppercase tracking-wider font-bold">Час (1 шт)</span>
                              <p className="font-medium mt-1">{formatTime(catItem.catalogItem.printTime)}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-sm text-gray-600 mb-4 bg-white border border-gray-100 rounded-xl p-3 flex items-start gap-2">
                    <span className="text-xl leading-none">📦</span>
                    <div>
                      <span className="text-gray-400 text-xs block mb-0.5 uppercase tracking-wider font-bold">Доставка:</span>
                      <span className="font-medium">{item.group.deliveryAddress}</span>
                    </div>
                  </div>

                  {getNextStatuses(item.status).length > 0 && (
                    <div className="flex gap-3 mt-4">
                      {getNextStatuses(item.status).map(status => (
                        <button
                          key={status}
                          onClick={() => handleStatusUpdate(item.id, status)}
                          disabled={updating === item.id}
                          className="flex-1 bg-purple-600 text-white py-2.5 rounded-lg text-sm font-bold hover:bg-purple-700 disabled:opacity-50 transition-colors shadow-sm"
                        >
                          {updating === item.id ? 'Оновлення...' : STATUS_LABELS[status]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default PrintJobsPage