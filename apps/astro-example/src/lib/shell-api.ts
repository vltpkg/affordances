// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { CartState } from './cart'
import type { Card } from './listing'
import type { ProductState } from './product'

// the islands' one door to src/pages/api. types only from ./lib: the store stays on the server

export type CartPage = CartState & { upsell: Card[] }
export type Order = {
  id: string
  placedAt: string
  placed: string
  items: { name: string; variant: string | null; quantity: number }[]
  total: string
}

const read = async <T>(path: string): Promise<T> => {
  const response = await fetch(path, { headers: { accept: 'application/json' } })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response.json() as Promise<T>
}

// a form post, so astro's checkOrigin guards it; the store's refusals come back as { error }
const post = async (path: string, data: FormData = new FormData()) => {
  const response = await fetch(path, { method: 'POST', body: data })
  const body = (await response.json()) as { count?: number; error?: string }
  if (!response.ok) throw new Error(body.error ?? `${path} answered ${response.status}`)
  // islands run in isolation, so the header's count hears about cart changes through this event
  if (typeof body.count === 'number') cartChanged(body.count)
  return body
}

const cartEvent = 'shell:cart'

export const cartChanged = (count: number) =>
  window.dispatchEvent(new CustomEvent(cartEvent, { detail: count }))

export const onCartChange = (listener: (count: number) => void) => {
  const handle = (event: Event) => listener((event as CustomEvent<number>).detail)
  window.addEventListener(cartEvent, handle)
  return () => window.removeEventListener(cartEvent, handle)
}

export const getCart = () => read<CartPage>('/api/cart')
export const getProduct = (slug: string) =>
  read<ProductState>(`/api/products/${encodeURIComponent(slug)}`)
export const getOrders = () => read<{ orders: Order[] }>('/api/orders')
export const search = (q: string) =>
  read<{ search: { query: string; results: Card[] } }>(`/api/search?q=${encodeURIComponent(q)}`)

export const addToCart = (data: FormData) => post('/api/cart/add', data)
export const updateQuantity = (data: FormData) => post('/api/cart/update', data)
export const removeItem = (data: FormData) => post('/api/cart/remove', data)
export const placeOrder = () => post('/api/orders')
