import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

const Navbar = () => {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const { getItemsCount } = useCartStore()
  const itemsCount = getItemsCount(user?.id || null)

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <nav className="bg-white shadow-md px-8 py-4 flex items-center justify-between">
      
      <Link to="/" className="text-2xl font-bold text-purple-600">
        FABBLY
      </Link>

      <div className="flex gap-6">
        <Link to="/" className="hover:text-purple-600">Головна</Link>
        <Link to="/catalog" className="hover:text-purple-600">Каталог</Link>
        {/* <Link to="/support" className="hover:text-purple-600">Підтримка</Link> */}

        {user?.role === 'CLIENT' && (
          <Link to="/custom-order" className="hover:text-purple-600">Замовити модель</Link>
        )}
        <Link to="/cart" className="relative hover:text-blue-600">🛒
        {itemsCount > 0 && (
        <span className="absolute -top-2 -right-2 bg-purple-600 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
          {itemsCount}
        </span>
        )}
        </Link>
        {user?.role === 'OPERATOR' && (
          <>
            <Link to="/management/printers" className="hover:text-purple-600">Принтери</Link>
            <Link to="/management/jobs" className="hover:text-purple-600">Завдання</Link>
            <Link to="/management/filaments" className="hover:text-purple-600">Склад</Link>
          </>
        )}

        {user?.role === 'MANAGER' && (
          <>
            <Link to="/management/orders" className="hover:text-purple-600">Замовлення</Link>
            <Link to="/management/analytics" className="hover:text-purple-600">Аналітика</Link>
          </>
        )}

        {user?.role === 'ADMIN' && (
          <>
            <Link to="/management/orders" className="hover:text-purple-600">Замовлення</Link>
            <Link to="/management/printers" className="hover:text-purple-600">Принтери</Link>
            <Link to="/management/filaments" className="hover:text-purple-600">Склад</Link>
            <Link to="/admin/catalog" className="hover:text-purple-600">Керування товарами</Link>
            <Link to="/admin/users" className="hover:text-purple-600">Користувачі</Link>
            <Link to="/admin/settings" className="hover:text-purple-600">Налаштування цін</Link>
          </>
        )}
      </div>

      <div className="flex gap-4 items-center">
        {user ? (
          <>
            <Link to="/orders" className="hover:text-purple-600">
              Замовлення
            </Link>
            <Link to="/profile" className="hover:text-purple-600">
              {user.firstName}
            </Link>
            <button
              onClick={handleLogout}
              className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600"
            >
              Вийти
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="hover:text-purple-600">Вхід</Link>
            <Link
              to="/register"
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
            >
              Реєстрація
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}

export default Navbar