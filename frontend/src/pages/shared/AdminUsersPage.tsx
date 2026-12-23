import { useEffect, useState } from 'react'
import { userApi } from '../../api/auth.api'
import { useAuthStore } from '../../store/authStore'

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

const roleColors: Record<string, string> = {
  CLIENT: 'bg-gray-100 text-gray-700',
  OPERATOR: 'bg-blue-100 text-blue-700',
  MANAGER: 'bg-yellow-100 text-yellow-700',
  ADMIN: 'bg-red-100 text-red-700',
}

const AdminUsersPage = () => {
  const { user: currentUser } = useAuthStore()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await userApi.getAllUsers()
        setUsers(res.data)
      } catch {
        console.error('Помилка завантаження користувачів')
      } finally {
        setLoading(false)
      }
    }
    fetchUsers()
  }, [])

  const handleRoleChange = async (id: string, role: string) => {
    setUpdatingId(id)
    try {
      await userApi.updateUserRole(id, role)
      setUsers(users.map(u => u.id === id ? { ...u, role } : u))
      setSuccess('Роль успішно змінено!')
      setTimeout(() => setSuccess(''), 3000)
    } catch {
      console.error('Помилка зміни ролі')
    } finally {
      setUpdatingId(null)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500">Завантаження...</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">
          Користувачі
          <span className="ml-3 text-lg font-normal text-gray-500">
            ({users.length})
          </span>
        </h1>

        {success && (
          <div className="bg-green-50 text-green-600 px-4 py-3 rounded-lg mb-6">
            {success} ✓
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Користувач</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Email</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Телефон</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Дата реєстрації</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-gray-500">Роль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map(user => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-600 flex items-center justify-center text-white font-bold text-sm">
                        {user.firstName[0]}{user.lastName[0]}
                      </div>
                      <span className="font-medium text-gray-800">
                        {user.firstName} {user.lastName}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{user.email}</td>
                  <td className="px-6 py-4 text-gray-600">{user.phone || '—'}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {new Date(user.createdAt).toLocaleDateString('uk-UA')}
                  </td>
                  <td className="px-6 py-4">
                    {user.id === currentUser?.id ? (
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${roleColors[user.role]}`}>
                        {roleLabels[user.role]} (ви)
                      </span>
                    ) : (
                      <select
                        value={user.role}
                        onChange={(e) => handleRoleChange(user.id, e.target.value)}
                        disabled={updatingId === user.id}
                        className="border border-gray-300 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                      >
                        <option value="CLIENT">Клієнт</option>
                        <option value="OPERATOR">Оператор</option>
                        <option value="MANAGER">Менеджер</option>
                        <option value="ADMIN">Адміністратор</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default AdminUsersPage