import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { useCartStore } from '@/store/cartStore'
import type { CartItem } from '@/types/product'

interface ServerCartItem {
  productId: number
  name: string
  weight: string
  price: number
  originalPrice: number
  img: string
  qty: number
}

let syncedToken: string | null = null // token whose server cart has been merged in
let timer: ReturnType<typeof setTimeout> | undefined

const toPayload = (items: Record<string, CartItem>) =>
  Object.values(items).map((i) => ({
    productId: Number(i.id),
    name: i.name,
    weight: i.weight,
    price: i.price,
    originalPrice: i.originalPrice,
    img: i.img,
    qty: i.qty,
  }))

async function pullAndMerge(token: string) {
  try {
    const { data } = await api.get<ServerCartItem[]>('/cart')
    if (useAuthStore.getState().token !== token) return
    const local = useCartStore.getState().items
    const merged: Record<string, CartItem> = { ...local }
    for (const s of data) {
      const id = String(s.productId)
      if (merged[id]) {
        merged[id] = { ...merged[id], qty: Math.max(merged[id].qty, s.qty) }
      } else {
        merged[id] = {
          id, name: s.name, weight: s.weight, price: s.price,
          originalPrice: s.originalPrice, img: s.img, qty: s.qty,
        } as unknown as CartItem
      }
    }
    syncedToken = token
    useCartStore.setState({ items: merged })
    await api.put('/cart', { items: toPayload(merged) })
  } catch {
    // Offline / server error: keep the local cart; retry on next login.
  }
}

function push() {
  const token = useAuthStore.getState().token
  if (!token || syncedToken !== token) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    api.put('/cart', { items: toPayload(useCartStore.getState().items) }).catch(() => {})
  }, 800)
}

/** Keeps a logged-in customer's cart in sync with the server across devices. */
export function startCartSync() {
  const check = () => {
    const { token, _hasHydrated } = useAuthStore.getState()
    if (!_hasHydrated) return
    if (!token) { syncedToken = null; return }
    if (syncedToken !== token) pullAndMerge(token)
  }
  useAuthStore.subscribe(check)
  useCartStore.subscribe(push)
  check()
}
