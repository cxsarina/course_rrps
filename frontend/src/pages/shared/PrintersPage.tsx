import { useEffect, useState } from 'react'
import { printerApi, orderApi } from '../../api/auth.api'
import { useAuthStore } from '../../store/authStore'
import PrinterMonitor from '../../components/PrinterMonitor'
interface Printer {
  id: string
  name: string
  model: string
  ipAddress: string
  accessCode: string | null
  serialNumber: string | null
  status: 'IDLE' | 'PRINTING' | 'ERROR' | 'OFFLINE'
}

interface QueuedOrder {
  id: string
  orderType: 'CATALOG' | 'CUSTOM'
  catalogDetails: {
    items: Array<{
      material: string
      catalogItem: {
        name: string
        slicedFiles: Array<{ material: string; fileUrl: string }>
      }
    }>
  } | null
  customDetails: {
    fileName: string
    material: string
    slicedFileUrl: string | null
  } | null
}

interface ApiError {
  response?: {
    data?: {
      message?: string
    }
  }
}

const STATUS_COLORS: Record<string, string> = {
  IDLE: 'bg-green-100 text-green-700 border-green-200',
  PRINTING: 'bg-blue-100 text-blue-700 border-blue-200',
  ERROR: 'bg-red-100 text-red-700 border-red-200',
  OFFLINE: 'bg-gray-100 text-gray-500 border-gray-200',
}

const STATUS_LABELS: Record<string, string> = {
  IDLE: 'Готовий до друку',
  PRINTING: 'Друк',
  ERROR: 'Помилка',
  OFFLINE: 'Офлайн',
}

const PrintersPage = () => {
  const { user } = useAuthStore()
  const [printers, setPrinters] = useState<Printer[]>([])
  const [queuedOrders, setQueuedOrders] = useState<QueuedOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [monitorPrinter, setMonitorPrinter] = useState<{ id: string; name: string } | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [newPrinter, setNewPrinter] = useState({
    name: '', model: 'Bambu Lab A1', ipAddress: '', accessCode: '', serialNumber: '',
  })

  const [selectedOrderMap, setSelectedOrderMap] = useState<Record<string, string>>({})

  const fetchData = async () => {
    try {
      const [printersRes, ordersRes] = await Promise.all([
        printerApi.getAll(),
        orderApi.getQueuedDetails() 
      ])
      setPrinters(printersRes.data)
      setQueuedOrders(ordersRes.data)
    } catch {
      setError('Помилка завантаження даних')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 5000)
    return () => clearInterval(interval)
  }, [])

  const handleAddPrinter = async () => {
    setError('')
    if (!newPrinter.name || !newPrinter.ipAddress) return setError('Заповніть назву та IP')
    try {
      await printerApi.create(newPrinter)
      setSuccess('Принтер додано!')
      setShowAddForm(false)
      setNewPrinter({ name: '', model: 'Bambu Lab A1', ipAddress: '', accessCode: '', serialNumber: '' })
      setTimeout(() => setSuccess(''), 12000)
      fetchData()
    } catch (err: unknown) {
      const apiError = err as ApiError
      setError(apiError.response?.data?.message || 'Помилка додавання')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Видалити принтер?')) return
    try {
      await printerApi.delete(id)
      setSuccess('Принтер видалено!')
      setTimeout(() => setSuccess(''), 3000)
      fetchData()
    } catch {
      setError('Не вдалося видалити')
    }
  }

  const handleStartPrint = async (printerId: string) => {
    setError('')
    const orderId = selectedOrderMap[printerId]

    if (!orderId) return setError('Оберіть замовлення зі списку черги')

    try {
      const result = await printerApi.startPrint(printerId, orderId)
      setSuccess(result.data.message)
      setTimeout(() => setSuccess(''), 15000)
      setSelectedOrderMap(prev => ({ ...prev, [printerId]: '' }))
      fetchData()
    } catch (err: unknown) {
      const apiError = err as ApiError
      setError(apiError.response?.data?.message || 'Не вдалося запустити друк')
    }
  }

  const getOrderName = (order: QueuedOrder) => {
    const idTag = `#${order.id.slice(-4).toUpperCase()}`
    if (order.orderType === 'CATALOG' && order.catalogDetails?.items?.[0]) {
      const firstItem = order.catalogDetails.items[0]
      return `${idTag} ${firstItem.catalogItem.name} (${firstItem.material})`
    } else if (order.orderType === 'CUSTOM' && order.customDetails) {
      return `${idTag} Кастом: ${order.customDetails.fileName} (${order.customDetails.material})`
    }
    return `${idTag} Замовлення`
  }

  const getFileUrl = (orderId: string) => {
    const order = queuedOrders.find(o => o.id === orderId)
    if (!order) return null

    if (order.orderType === 'CATALOG' && order.catalogDetails?.items?.[0]) {
      const firstItem = order.catalogDetails.items[0]
      const file = firstItem.catalogItem.slicedFiles?.find(f => f.material === firstItem.material)
      return file?.fileUrl || null
    }
    if (order.orderType === 'CUSTOM' && order.customDetails) {
      return order.customDetails.slicedFileUrl
    }
    return null
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Керування принтерами</h1>
          {user?.role === 'ADMIN' && (
            <button
              onClick={() => { setShowAddForm(!showAddForm); setError(''); }}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 font-medium"
            >
              + Додати принтер
            </button>
          )}
        </div>

        {error && <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-6 border border-red-100">{error} ❌</div>}
        {success && <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6 border border-green-100">{success} ✓</div>}

        {showAddForm && user?.role === 'ADMIN' && (
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-purple-100">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Налаштування нового принтера</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-500 mb-1 font-medium">Назва пристрою</label>
                <input
                  value={newPrinter.name}
                  onChange={e => setNewPrinter({ ...newPrinter, name: e.target.value })}
                  placeholder="Bambu A1 #1"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-gray-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1 font-medium">Модель</label>
                <input
                  value={newPrinter.model}
                  onChange={e => setNewPrinter({ ...newPrinter, model: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-gray-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1 font-medium">Локальна IP-адреса</label>
                <input
                  value={newPrinter.ipAddress}
                  onChange={e => setNewPrinter({ ...newPrinter, ipAddress: e.target.value })}
                  placeholder="192.168.0.126"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-gray-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1 font-medium">Код доступу (Access Code)</label>
                <input
                  value={newPrinter.accessCode}
                  onChange={e => setNewPrinter({ ...newPrinter, accessCode: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-gray-50 focus:bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm text-gray-500 mb-1 font-medium">Серійний номер (Serial Number)</label>
                <input
                  value={newPrinter.serialNumber}
                  onChange={e => setNewPrinter({ ...newPrinter, serialNumber: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none bg-gray-50 focus:bg-white"
                />
              </div>
            </div>
            <div className="flex gap-4 mt-6">
              <button onClick={handleAddPrinter} className="bg-purple-600 text-white px-6 py-2.5 rounded-lg hover:bg-purple-700 font-bold shadow-sm">Підключити пристрій</button>
              <button onClick={() => setShowAddForm(false)} className="border border-gray-300 px-6 py-2.5 rounded-lg hover:bg-gray-100 font-medium text-gray-700 bg-gray-50">Скасувати</button>
            </div>
          </div>
        )}

        {printers.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center text-gray-400">
            <p className="text-4xl mb-4">🖨️</p>
            <p>У системі немає доданих принтерів.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {printers.map(printer => {
              const selectedFileUrl = selectedOrderMap[printer.id] ? getFileUrl(selectedOrderMap[printer.id]) : null

              return (
                <div key={printer.id} className={`bg-white rounded-2xl shadow-sm p-6 flex flex-col justify-between border-2 transition-all ${printer.status === 'PRINTING' ? 'border-blue-400 shadow-md' : 'border-transparent hover:border-gray-200'}`}>
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-bold text-xl text-gray-800">{printer.name}</h3>
                        <button
                          onClick={() => setMonitorPrinter({ id: printer.id, name: printer.name })}
                          title="Моніторинг друку"
                          className="text-blue-500 hover:text-blue-700 text-xl"
                        >
                          🖨️
                        </button>
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wide">{printer.model}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_COLORS[printer.status]}`}>
                        {STATUS_LABELS[printer.status]}
                      </span>
                      {monitorPrinter && (
                        <PrinterMonitor
                          printerId={monitorPrinter.id}
                          printerName={monitorPrinter.name}
                          onClose={() => setMonitorPrinter(null)}
                        />
                      )}
                    </div>

                    <div className="bg-gray-50 rounded-xl p-3.5 mb-4 border border-gray-100 text-xs text-gray-600">
                      <div className="grid grid-cols-2 gap-y-1.5">
                        <div className="text-gray-400">Мережевий IP:</div>
                        <div className="font-mono font-medium text-gray-800 text-right">{printer.ipAddress}</div>
                        <div className="text-gray-400">Серійний номер:</div>
                        <div className="font-mono font-medium text-gray-800 text-right truncate pl-4">{printer.serialNumber || '—'}</div>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-4 mt-2">
                      <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Запустити друк із черги</label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={selectedOrderMap[printer.id] || ''}
                          disabled={printer.status === 'OFFLINE' || printer.status === 'PRINTING'}
                          onChange={e => setSelectedOrderMap({ ...selectedOrderMap, [printer.id]: e.target.value })}
                          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-gray-50 focus:bg-white disabled:opacity-50 transition-all"
                        >
                          <option value="">-- Оберіть замовлення з черги ({queuedOrders.length}) --</option>
                          {queuedOrders.map(order => (
                            <option key={order.id} value={order.id}>
                              {getOrderName(order)}
                            </option>
                          ))}
                        </select>
                        
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => handleStartPrint(printer.id)}
                            disabled={printer.status === 'OFFLINE' || printer.status === 'PRINTING' || !selectedOrderMap[printer.id]}
                            className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                          >
                            Друк
                          </button>
                          
                          {selectedFileUrl && (
                            <a
                              href={selectedFileUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Завантажити файл для перевірки"
                              className="bg-purple-100 text-purple-600 px-3 py-2 rounded-lg hover:bg-purple-200 text-sm font-medium border border-purple-200 transition-colors flex items-center justify-center"
                            >
                              📥 Файл
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {user?.role === 'ADMIN' && (
                    <div className="mt-5 flex justify-end pt-2 border-t border-gray-50">
                      <button
                        onClick={() => handleDelete(printer.id)}
                        className="text-xs text-red-500 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition-colors border border-transparent hover:border-red-100"
                      >
                        Видалити пристрій
                      </button>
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

export default PrintersPage