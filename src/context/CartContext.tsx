'use client'
import { medusaPurchasingBlocked, MEDUSA_PURCHASING_BLOCKED } from '@/lib/medusa-preview'


import {
  createContext, useContext, useEffect, useState, useCallback,
  type ReactNode,
} from 'react'
import { toShopPath } from '@/lib/shop-paths'
import type { CartItem } from '@/lib/cart'

interface CartContextValue {
  items: CartItem[]
  count: number
  addItem: (item: Omit<CartItem, 'id' | 'addedAt'>) => void
  removeItem: (id: string) => void
  updateArtwork: (id: string, artworkUrl: string, artworkFilename: string) => void
  clearCart: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

// Bump when authoritative pricing changes so stale browser totals cannot linger.
const STORAGE_KEY = 'lp_cart_v3'

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [hydrated, setHydrated] = useState(false)

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage hydration
      if (raw) setItems(JSON.parse(raw).map((item: CartItem) => ({ ...item, productPath: toShopPath(item.productPath) })))
    } catch {
      // ignore parse errors
    }
    setHydrated(true)
  }, [])

  // Persist on every change (after hydration)
  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items, hydrated])

  const addItem = useCallback((item: Omit<CartItem, 'id' | 'addedAt'>) => {
    if (medusaPurchasingBlocked) throw new Error(MEDUSA_PURCHASING_BLOCKED)
    const newItem: CartItem = {
      ...item,
      productPath: toShopPath(item.productPath),
      // getRandomValues also works on private HTTP previews; randomUUID requires HTTPS.
      id: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() :
        Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''),
      addedAt: Date.now(),
    }
    setItems(prev => [...prev, newItem])
  }, [])

  const removeItem = useCallback((id: string) => {
    setItems(prev => prev.filter(i => i.id !== id))
  }, [])

  const updateArtwork = useCallback((id: string, artworkUrl: string, artworkFilename: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, artworkUrl, artworkFilename } : i))
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  return (
    <CartContext.Provider value={{
      items,
      count: items.length,
      addItem,
      removeItem,
      updateArtwork,
      clearCart,
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
