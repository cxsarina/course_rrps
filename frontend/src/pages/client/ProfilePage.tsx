import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { userApi } from '../../api/auth.api'

interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  phone: string | null
  role: string
  createdAt: string
}

const roleLabels: Record<string, string> = {
  CLIENT: 'Клієнт',
  OPERATOR: 'Оператор',
  MANAGER: 'Менеджер',
  ADMIN: 'Адміністратор',
}

const ProfilePage = () => {
  const { user: authUser, setUser } = useAuthStore()
  const [user, setUserData] = useState<User | null>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await userApi.getProfile()
        setUserData(res.data)
        setForm({
          firstName: res.data.firstName,
          lastName: res.data.lastName,
          phone: res.data.phone || '',
        })
      } catch {
        console.error('Помилка завантаження профілю')
      }
    }
    fetchProfile()
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSave = async () => {
    setLoading(true)
    try {
      const res = await userApi.updateProfile(form)
      setUserData({ ...user!, ...res.data })
      setUser({ ...authUser!, firstName: res.data.firstName })
      setEditing(false)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch {
      console.error('Помилка оновлення профілю')
    } finally {
      setLoading(false)
    }
  }

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Мій профіль</h1>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">
            Профіль успішно оновлено! ✓
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm p-8">
          <div className="flex items-center gap-6 mb-8">
            <div className="w-20 h-20 rounded-full bg-purple-600 flex items-center justify-center text-white text-3xl font-bold">
              {user.firstName[0]}{user.lastName[0]}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">
                {user.firstName} {user.lastName}
              </h2>
              <span className="inline-block mt-1 px-3 py-1 bg-blue-100 text-purple-700 rounded-full text-sm font-medium">
                {roleLabels[user.role]}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-sm text-gray-500 mb-1">Email</label>
              <p className="text-gray-800 font-medium">{user.email}</p>
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-1">Ім'я</label>
              {editing ? (
                <input
                  name="firstName"
                  value={form.firstName}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              ) : (
                <p className="text-gray-800 font-medium">{user.firstName}</p>
              )}
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-1">Прізвище</label>
              {editing ? (
                <input
                  name="lastName"
                  value={form.lastName}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              ) : (
                <p className="text-gray-800 font-medium">{user.lastName}</p>
              )}
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-1">Телефон</label>
              {editing ? (
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+380XXXXXXXXX"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              ) : (
                <p className="text-gray-800 font-medium">{user.phone || 'Не вказано'}</p>
              )}
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-1">Дата реєстрації</label>
              <p className="text-gray-800 font-medium">
                {new Date(user.createdAt).toLocaleDateString('uk-UA')}
              </p>
            </div>
          </div>

          <div className="flex gap-4 mt-8">
            {editing ? (
              <>
                <button
                  onClick={handleSave}
                  disabled={loading}
                  className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50"
                >
                  {loading ? 'Збереження...' : 'Зберегти'}
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="border border-gray-300 px-6 py-2 rounded-lg hover:bg-gray-50"
                >
                  Скасувати
                </button>
              </>
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700"
              >
                Редагувати
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProfilePage