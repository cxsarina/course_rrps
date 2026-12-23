import { useEffect, useState } from 'react'
import { catalogApi } from '../../api/auth.api'

interface PriceSettings {
  pricePerHour: number
  markupPercent: number
  depositPercent: number
  complexityMarkup: number
  timeMarginPercent: number
  electricityPerHour: number
}

const AdminSettingsPage = () => {
  const [settings, setSettings] = useState<PriceSettings>({
    pricePerHour: 15,
    markupPercent: 30,
    depositPercent: 50,
    complexityMarkup: 0.3,
    timeMarginPercent: 20,
    electricityPerHour: 5,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await catalogApi.getPriceSettings()
        setSettings(res.data)
      } catch {
        console.error('Помилка завантаження налаштувань')
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await catalogApi.updatePriceSettings({ ...settings })
      setSuccess('Налаштування збережено!')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      console.error('Помилка збереження налаштувань:', err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Налаштування ціноутворення</h1>
        <p className="text-gray-500 mb-8">Ці параметри впливають на розрахунок вартості всіх замовлень</p>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">{success} ✓</div>
        )}

        <div className="bg-white rounded-2xl shadow-sm p-6 flex flex-col gap-5">

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ціна за годину роботи принтера (грн)
            </label>
            <p className="text-xs text-gray-400 mb-2">Амортизація обладнання, без електрики</p>
            <input
              type="number"
              value={settings.pricePerHour}
              onChange={e => setSettings({ ...settings, pricePerHour: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Вартість електроенергії (грн/год)
            </label>
            <p className="text-xs text-gray-400 mb-2">Споживання принтера за годину друку</p>
            <input
              type="number"
              value={settings.electricityPerHour}
              onChange={e => setSettings({ ...settings, electricityPerHour: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Націнка / прибуток (%)
            </label>
            <p className="text-xs text-gray-400 mb-2">Відсоток понад собівартість матеріалу та часу</p>
            <input
              type="number"
              value={settings.markupPercent}
              onChange={e => setSettings({ ...settings, markupPercent: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Надбавка за складність (0-1)
            </label>
            <p className="text-xs text-gray-400 mb-2">
              Максимальний відсоток надбавки для найскладніших моделей (наприклад 0.3 = до 30%)
            </p>
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              value={settings.complexityMarkup}
              onChange={e => setSettings({ ...settings, complexityMarkup: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Буфер часу друку (%)
            </label>
            <p className="text-xs text-gray-400 mb-2">
              Запас на випадок якщо реальний друк займе більше часу ніж розрахував слайсер
            </p>
            <input
              type="number"
              value={settings.timeMarginPercent}
              onChange={e => setSettings({ ...settings, timeMarginPercent: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Передоплата для кастомних замовлень (%)
            </label>
            <p className="text-xs text-gray-400 mb-2">
              Застосовується для замовлень дорожче 200 грн
            </p>
            <input
              type="number"
              value={settings.depositPercent}
              onChange={e => setSettings({ ...settings, depositPercent: Number(e.target.value.replace(',', '.')) })}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 mt-2"
          >
            {saving ? 'Збереження...' : 'Зберегти налаштування'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default AdminSettingsPage