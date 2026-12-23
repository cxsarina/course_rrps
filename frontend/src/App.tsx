import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'




// публічні сторінки
import HomePage from './pages/public/HomePage'
import CatalogPage from './pages/public/CatalogPage'
import CatalogItemPage from './pages/public/CatalogItemPage'
import LoginPage from './pages/public/LoginPage'
import RegisterPage from './pages/public/RegisterPage'
import SupportPage from './pages/public/SupportPage'
import NotFoundPage from './pages/public/NotFoundPage'
import CartPage from './pages/client/CartPage'


// клієнтські сторінки
import ProfilePage from './pages/client/ProfilePage'
import OrdersPage from './pages/client/OrdersPage'
import OrderDetailPage from './pages/client/OrderDetailPage'
import CustomOrderPage from './pages/client/CustomOrderPage'
import CustomOrderSettingsPage from './pages/client/CustomOrderSettingsPage'
import CheckoutPage from './pages/client/CheckoutPage'

// спільні сторінки
import OrdersManagementPage from './pages/shared/OrdersManagementPage'
import PrintersPage from './pages/shared/PrintersPage'
import PrintJobsPage from './pages/shared/PrintJobsPage'
import AnalyticsPage from './pages/shared/AnalyticsPage'
import FilamentsPage from './pages/shared/FilamentsPage'
import AdminUsersPage from './pages/shared/AdminUsersPage'
import AdminCatalogPage from './pages/shared/AdminCatalogPage'
import AdminSettingsPage from './pages/shared/AdminSettingsPage'

function App() {
  const { user } = useAuthStore()

  return (
    <BrowserRouter>
    <Navbar />
      <Routes>
        {}
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:id" element={<CatalogItemPage />} />
        <Route path="/support" element={<SupportPage />} />

        {}
        <Route path="/login" element={
          user ? <Navigate to="/" replace /> : <LoginPage />
        } />
        <Route path="/register" element={
          user ? <Navigate to="/" replace /> : <RegisterPage />
        } />

        {}
        <Route path="/profile" element={
          <ProtectedRoute><ProfilePage /></ProtectedRoute>
        } />
        <Route path="/orders" element={
          <ProtectedRoute><OrdersPage /></ProtectedRoute>
        } />
        <Route path="/orders/:id" element={
          <ProtectedRoute><OrderDetailPage /></ProtectedRoute>
        } />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/custom-order" element={
          <ProtectedRoute roles={['CLIENT']}><CustomOrderPage /></ProtectedRoute>
        } />

        {}
        <Route path="/management/orders" element={
          <ProtectedRoute roles={['MANAGER', 'ADMIN']}><OrdersManagementPage /></ProtectedRoute>
        } />
        <Route path="/management/analytics" element={
          <ProtectedRoute roles={['MANAGER', 'ADMIN']}><AnalyticsPage /></ProtectedRoute>
        } />

        {}
        <Route path="/management/printers" element={
          <ProtectedRoute roles={['OPERATOR', 'ADMIN']}><PrintersPage /></ProtectedRoute>
        } />
        <Route path="/management/jobs" element={
          <ProtectedRoute roles={['OPERATOR', 'ADMIN']}><PrintJobsPage /></ProtectedRoute>
        } />
        <Route path="/management/filaments" element={
          <ProtectedRoute roles={['OPERATOR', 'ADMIN']}><FilamentsPage /></ProtectedRoute>
        } />

        {}
        <Route path="/admin/users" element={
          <ProtectedRoute roles={['ADMIN']}><AdminUsersPage /></ProtectedRoute>
        } />
        <Route path="/admin/catalog" element={
          <ProtectedRoute roles={['ADMIN']}><AdminCatalogPage /></ProtectedRoute>
        } />
        <Route path="/custom-order/settings" element={
          <ProtectedRoute roles={['CLIENT']}><CustomOrderSettingsPage /></ProtectedRoute>
        } />
        <Route path="/admin/settings" element={
          <ProtectedRoute roles={['ADMIN']}><AdminSettingsPage /></ProtectedRoute>
        } />

        <Route path="/checkout" element={<CheckoutPage />} />

        {}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App