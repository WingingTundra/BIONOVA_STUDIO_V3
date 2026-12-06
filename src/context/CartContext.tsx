import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAuth } from './AuthContext'

export type CartItemKind = 'course' | 'product' | 'question_subscription'

export interface CartItem {
  kind: CartItemKind
  id: string
  title: string
  subtitle?: string
  priceToman: number
  quantity?: number
  deliveryMode?: 'digital' | 'print'
  deliveryFeeToman?: number
  imageUrl?: string
}

interface CartContextValue {
  items: CartItem[]
  count: number
  subtotalToman: number
  addItem: (item: CartItem) => void
  removeItem: (kind: CartItemKind, id: string) => void
  updateItem: (kind: CartItemKind, id: string, patch: Partial<CartItem>) => void
  hasItem: (kind: CartItemKind, id: string) => boolean
  clearCart: () => void
}

const CartContext = createContext<CartContextValue | undefined>(undefined)

function storageKey(userId?: string | null) {
  return `bionova_cart_v1:${userId || 'guest'}`
}

function readStoredCart(key: string): CartItem[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (i) =>
        i &&
        typeof i.id === 'string' &&
        ['course', 'product', 'question_subscription'].includes(i.kind) &&
        typeof i.title === 'string'
    )
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const key = storageKey(user?.id)
  const [items, setItems] = useState<CartItem[]>(() => readStoredCart(storageKey(null)))

  useEffect(() => {
    const scoped = readStoredCart(key)
    const guest = key === storageKey(null) ? [] : readStoredCart(storageKey(null))
    if (guest.length > 0 && key !== storageKey(null)) {
      const merged = [...scoped]
      for (const g of guest) {
        if (!merged.some((m) => m.kind === g.kind && m.id === g.id)) {
          merged.push(g)
        }
      }
      setItems(merged.slice(0, 20))
      try {
        localStorage.removeItem(storageKey(null))
      } catch {}
    } else {
      setItems(scoped)
    }
  }, [key])

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(items.slice(0, 20)))
    } catch {}
  }, [key, items])

  const addItem = (item: CartItem) => {
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.kind === item.kind && x.id === item.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], ...item }
        return next
      }
      if (prev.length >= 20) return prev
      return [...prev, item]
    })
  }

  const removeItem = (kind: CartItemKind, id: string) => {
    setItems((prev) => prev.filter((x) => !(x.kind === kind && x.id === id)))
  }

  const updateItem = (kind: CartItemKind, id: string, patch: Partial<CartItem>) => {
    setItems((prev) =>
      prev.map((x) => (x.kind === kind && x.id === id ? { ...x, ...patch } : x))
    )
  }

  const hasItem = (kind: CartItemKind, id: string) =>
    items.some((x) => x.kind === kind && x.id === id)

  const clearCart = () => setItems([])

  const subtotalToman = items.reduce(
    (sum, item) =>
      sum +
      Math.max(0, Number(item.priceToman) || 0) * Math.max(1, Number(item.quantity) || 1) +
      (item.deliveryMode === 'print' ? Math.max(0, Number(item.deliveryFeeToman) || 0) : 0),
    0
  )

  return (
    <CartContext.Provider
      value={{
        items,
        count: items.length,
        subtotalToman,
        addItem,
        removeItem,
        updateItem,
        hasItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider')
  }
  return ctx
}
