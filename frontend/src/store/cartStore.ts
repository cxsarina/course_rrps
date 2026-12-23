import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CatalogCartItem {
  type: 'CATALOG'
  id: string
  catalogItemId: string
  name: string
  price: number
  quantity: number
  imageUrl?: string
  material: string
  color?: string
  filamentId?: string
}

export interface CustomCartItem {
  type: 'CUSTOM'
  id: string
  filename: string
  originalName: string
  fileUrl: string
  material: string
  infill: number
  layerHeight: string
  supports: boolean
  filamentId: string
  filamentColor: string
  filamentName: string
  quantity: number
  price: number
  sliceData: {
    filament_used_g: number
    estimated_time_minutes: number
    has_supports: boolean
    price?: {
      materialCost: number
      timeCost: number
      complexityFee: number
      markup: number
      totalWithQuantity: number
      breakdown: Record<string, number>
    }
  }
  analysisData: {
    features: Record<string, number | boolean>
    recommendations: {
      material: string
      infill: number
      needs_supports: boolean
    }
    issues: Array<{ type: string; severity: string; message: string }>
  }
  slicedFileUrl?: string | null
}

export type CartItem = CatalogCartItem | CustomCartItem

interface CartData {
  userId: string | null
  items: CartItem[]
}

interface CartStore {
  carts: CartData[]
  addCatalogItem: (item: Omit<CatalogCartItem, 'id' | 'type'>, userId: string | null) => void
  addCustomItem: (item: Omit<CustomCartItem, 'id' | 'type'>, userId: string | null) => void
  removeItem: (id: string, userId: string | null) => void
  updateQuantity: (id: string, quantity: number, userId: string | null) => void
  clearCart: (userId: string | null) => void
  getItems: (userId: string | null) => CartItem[]
  getTotalPrice: (userId: string | null) => number
  getItemsCount: (userId: string | null) => number
}

const getCart = (carts: CartData[], userId: string | null): CartData => {
  const key = userId || 'guest'
  return carts.find(c => c.userId === key) || { userId: key, items: [] }
}

const updateCart = (carts: CartData[], userId: string | null, items: CartItem[]): CartData[] => {
  const key = userId || 'guest'
  const exists = carts.find(c => c.userId === key)
  if (exists) {
    return carts.map(c => c.userId === key ? { ...c, items } : c)
  }
  return [...carts, { userId: key, items }]
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      carts: [],

      addCatalogItem: (item, userId) => {
        const key = userId || 'guest'
        const cart = getCart(get().carts, key)
        
        const existing = cart.items.find(
          i => i.type === 'CATALOG' && 
               (i as CatalogCartItem).catalogItemId === item.catalogItemId &&
               (i as CatalogCartItem).material === item.material &&
               (i as CatalogCartItem).filamentId === item.filamentId
        )
        
        let newItems: CartItem[]
        if (existing) {
          newItems = cart.items.map(i =>
            i.id === existing.id ? { ...i, quantity: i.quantity + item.quantity } : i
          )
        } else {
          newItems = [...cart.items, {
            ...item,
            type: 'CATALOG' as const,
            id: `catalog_${Date.now()}_${Math.random()}`
          }]
        }
        set({ carts: updateCart(get().carts, key, newItems) })
      },

      addCustomItem: (item, userId) => {
        const key = userId || 'guest'
        const cart = getCart(get().carts, key)
        const newItems = [...cart.items, {
          ...item,
          type: 'CUSTOM' as const,
          id: `custom_${Date.now()}_${Math.random()}`
        }]
        set({ carts: updateCart(get().carts, key, newItems) })
      },

      removeItem: (id, userId) => {
        const key = userId || 'guest'
        const cart = getCart(get().carts, key)
        const newItems = cart.items.filter(i => i.id !== id)
        set({ carts: updateCart(get().carts, key, newItems) })
      },

      updateQuantity: (id, quantity, userId) => {
        if (quantity < 1) return
        const key = userId || 'guest'
        const cart = getCart(get().carts, key)
        const newItems = cart.items.map(i => i.id === id ? { ...i, quantity } : i)
        set({ carts: updateCart(get().carts, key, newItems) })
      },

      clearCart: (userId) => {
        const key = userId || 'guest'
        set({ carts: updateCart(get().carts, key, []) })
      },

      getItems: (userId) => {
        const key = userId || 'guest'
        return getCart(get().carts, key).items
      },

      getTotalPrice: (userId) => {
        const key = userId || 'guest'
        return getCart(get().carts, key).items.reduce(
          (sum, item) => sum + item.price * item.quantity, 0
        )
      },

      getItemsCount: (userId) => {
        const key = userId || 'guest'
        return getCart(get().carts, key).items.reduce(
          (sum, item) => sum + item.quantity, 0
        )
      },
    }),
    { name: 'fabbly-cart' }
  )
)