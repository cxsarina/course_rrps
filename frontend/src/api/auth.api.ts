import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true, 
})

export const publicApi = axios.create({
  baseURL: 'http://localhost:5000/api',
})

export const authApi = {
  register: (data: {
    email: string
    password: string
    firstName: string
    lastName: string
    phone?: string
  }) => api.post('/auth/register', data),

  login: (data: {
    email: string
    password: string
  }) => api.post('/auth/login', data),

  logout: () => api.post('/auth/logout'),

  refresh: () => api.post('/auth/refresh'),
}
export const userApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data: { firstName: string; lastName: string; phone?: string }) =>
    api.put('/users/profile', data),
  getAllUsers: () => api.get('/users'),
  updateUserRole: (id: string, role: string) =>
    api.put(`/users/${id}/role`, { role }),
}

api.interceptors.request.use(
  (config) => {
    try {
      const storage = localStorage.getItem('fabbly-auth')
      if (storage) {
        const parsed = JSON.parse(storage)
        const token = parsed?.state?.accessToken
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
      }
    } catch (e) {
      console.error('Помилка читання токену:', e)
    }
    return config
  },
  (error) => Promise.reject(error)
)
export const modelApi = {
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('model', file)
    return api.post('/models/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
  delete: (filename: string) => api.delete(`/models/${filename}`),
  slice: (data: {
    filename: string
    material: string
    infill: number
    supports: boolean
    layerHeight: string
    filamentId?: string
    complexityScore?: number
    quantity?: number
  }) => api.post('/models/slice', data),
}
export const filamentApi = {
  getAll: () => api.get('/filaments'),
  getTypes: () => api.get('/filaments/types'),
  createType: (data: { material: string; basePricePerGram: number }) =>
    api.post('/filaments/types', data),
  updateType: (id: string, data: { basePricePerGram: number }) => 
    api.put(`/filaments/types/${id}`, data),
  create: (data: {
    name: string
    filamentTypeId: string
    color: string
    weightTotal: number
    pricePerGram?: number
    minWeightAlert?: number
  }) => api.post('/filaments', data),
  update: (id: string, data: object) => api.put(`/filaments/${id}`, data),
  delete: (id: string) => api.delete(`/filaments/${id}`),
  getAvailable: (material?: string) =>
    publicApi.get(`/filaments/available${material ? `?material=${material}` : ''}`),
  adjustWeight: (id: string, data: { delta: number; reason?: string }) =>
    api.put(`/filaments/${id}/adjust-weight`, data),
}

export const orderApi = {
  create: (data: Record<string, unknown>) => api.post('/orders', data),
  getMyOrders: () => api.get('/orders/my'),
  getAll: () => api.get('/orders'),
  updateGroupStatus: (id: string, data: Record<string, unknown>) => api.put(`/orders/${id}/status`, data),
  updateItemStatus: (id: string, data: Record<string, unknown>) => api.put(`/orders/item/${id}/status`, data),
  getQueuedDetails: () => api.get('/orders/queued-details'),
}

export const catalogApi = {
  
  getAll: () => publicApi.get('/catalog'),
  getOne: (id: string) => publicApi.get(`/catalog/${id}`),
  getPriceSettings: () => publicApi.get('/catalog/settings/price'),
  updatePriceSettings: (data: Record<string, unknown>) => api.put('/catalog/price-settings', data),
  
  getAllAdmin: () => api.get('/catalog/admin/all'),
  create: (data: Record<string, unknown>) => api.post('/catalog', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/catalog/${id}`, data),
  delete: (id: string) => api.delete(`/catalog/${id}`),
  addSlicedFile: (id: string, formData: FormData) =>
    api.post(`/catalog/${id}/files`, formData),
}

export const printerApi = {
  getAll: () => api.get('/printers'),
  create: (data: Record<string, unknown>) => api.post('/printers', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/printers/${id}`, data),
  delete: (id: string) => api.delete(`/printers/${id}`),
  startPrint: (id: string, orderId: string) => api.post(`/printers/${id}/print`, { orderId }),
  getTelemetryStream: (printerId: string, token: string) =>
    new EventSource(`http://localhost:5000/api/printers/${printerId}/telemetry?token=${token}`),
  getTransferStatus: (printerId: string) => api.get(`/printers/${printerId}/transfer-status`),
}
export default api
