import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

interface Props {
  children: React.ReactNode
  roles?: string[] // якщо не вказано — просто авторизований
}

const ProtectedRoute = ({ children, roles }: Props) => {
  const { user } = useAuthStore()

  // не авторизований
  if (!user) return <Navigate to="/login" replace />

  // немає потрібної ролі
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

export default ProtectedRoute