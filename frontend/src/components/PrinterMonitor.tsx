import { useEffect, useState, useRef } from 'react'
import { useAuthStore } from '../store/authStore'

interface PrinterTelemetry {
  nozzleTemp: number | null
  nozzleTempTarget: number | null
  bedTemp: number | null
  bedTempTarget: number | null
  progress: number | null
  remainingMinutes: number | null
  currentLayer: number | null
  totalLayers: number | null
  status: string | null
  fileName: string | null
  error?: string
}

interface Props {
  printerId: string
  printerName: string
  onClose: () => void
}

const STATUS_LABELS: Record<string, string> = {
  RUNNING: 'Друкується',
  PAUSE: 'Пауза',
  FINISH: 'Завершено',
  FAILED: 'Помилка',
  IDLE: 'Очікує',
  PREPARE: 'Підготовка',
  SLICING: 'Слайсинг',
}

const PrinterMonitor = ({ printerId, printerName, onClose }: Props) => {
  const { accessToken } = useAuthStore()
  const [telemetry, setTelemetry] = useState<PrinterTelemetry | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    const es = new EventSource(
      `http://localhost:5000/api/printers/${printerId}/telemetry?token=${accessToken}`
    )
    eventSourceRef.current = es

    es.onopen = () => setConnected(true)

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as PrinterTelemetry
        if (data.error) {
          setError(data.error)
        } else {
          setTelemetry(data)
          setError('')
        }
      } catch {
        console.error('Помилка парсингу телеметрії')
      }
    }

    es.onerror = () => {
      setConnected(false)
      setError('Не вдалося підключитись до принтера')
    }

    return () => {
      es.close()
    }
  }, [printerId, accessToken])

  const formatTime = (minutes: number | null) => {
    if (minutes === null) return '—'
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return h > 0 ? `${h} год ${m} хв` : `${m} хв`
  }

  const formatTemp = (temp: number | null, target: number | null) => {
    if (temp === null) return '—'
    return target ? `${temp}°C / ${target}°C` : `${temp}°C`
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">

        {/* Заголовок */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-800">{printerName}</h2>
            <div className="flex items-center gap-2 mt-1">
              <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-400'}`} />
              <span className="text-xs text-gray-500">
                {connected ? 'Підключено' : 'Немає зв\'язку'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-5">
          {error && (
            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          {!telemetry && !error && (
            <div className="text-center py-8 text-gray-400">
              <div className="text-3xl mb-3 animate-spin">⚙️</div>
              <p>Очікування даних від принтера...</p>
            </div>
          )}

          {telemetry && (
            <div className="flex flex-col gap-4">

              {/* Файл і статус */}
              {telemetry.fileName && (
                <div className="bg-gray-50 rounded-xl px-4 py-3">
                  <p className="text-xs text-gray-400 mb-1">Поточний файл</p>
                  <p className="font-medium text-gray-800 text-sm truncate">{telemetry.fileName}</p>
                  {telemetry.status && (
                    <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full mt-1 inline-block">
                      {STATUS_LABELS[telemetry.status] || telemetry.status}
                    </span>
                  )}
                </div>
              )}

              {/* Прогрес */}
              {telemetry.progress !== null && (
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-500">Прогрес друку</span>
                    <span className="font-bold text-gray-800">{telemetry.progress}%</span>
                  </div>
                  <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${telemetry.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Шари */}
              {telemetry.currentLayer !== null && telemetry.totalLayers !== null && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Шар</span>
                  <span className="font-bold text-gray-800">
                    {telemetry.currentLayer} / {telemetry.totalLayers}
                  </span>
                </div>
              )}

              {/* Час */}
              {telemetry.remainingMinutes !== null && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Залишилось</span>
                  <span className="font-bold text-gray-800">
                    {formatTime(telemetry.remainingMinutes)}
                  </span>
                </div>
              )}

              {/* Температури */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-orange-50 rounded-xl p-3">
                  <p className="text-xs text-orange-500 mb-1">Сопло</p>
                  <p className="font-bold text-gray-800 text-sm">
                    {formatTemp(telemetry.nozzleTemp, telemetry.nozzleTempTarget)}
                  </p>
                </div>
                <div className="bg-blue-50 rounded-xl p-3">
                  <p className="text-xs text-blue-500 mb-1">Стіл</p>
                  <p className="font-bold text-gray-800 text-sm">
                    {formatTemp(telemetry.bedTemp, telemetry.bedTempTarget)}
                  </p>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PrinterMonitor