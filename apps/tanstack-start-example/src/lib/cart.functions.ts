import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { loadCart } from './cart'
import { card, listing } from './listing'
import { getSessionId } from './session'

// seam (P1-graph): loadCart is what the cart's defineState returns
export const getCartPage = createServerFn().handler(() => {
  const state = loadCart(getSessionId())
  // what isn't in the cart yet and can still be bought
  const inCart = state.cart.items.map((item) => item.href)
  const upsell = store
    .listProducts()
    .map(listing)
    .filter((p) => p.inStock && !inCart.includes(p.href))
    .slice(0, 4)
    .map(card)
  return { ...state, upsell }
})

const session = () => {
  const sid = getSessionId()
  if (!sid) throw new Error('No session')
  return sid
}

const updateQuantityInput = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(0).max(10),
})

// seam (P1-graph): this server function becomes defineAction 'updateQuantity', with its stock guard and effects: ['cart']
export const updateQuantity = createServerFn({ method: 'POST' })
  .validator((data: FormData) => updateQuantityInput.parse(Object.fromEntries(data)))
  .handler(({ data: { sku, quantity } }) => {
    store.setQuantity(session(), sku, quantity)
  })

const removeItemInput = z.object({ sku: z.string() })

// seam (P1-graph): this server function becomes defineAction 'removeItem', with effects: ['cart']
export const removeItem = createServerFn({ method: 'POST' })
  .validator((data: FormData) => removeItemInput.parse(Object.fromEntries(data)))
  .handler(({ data: { sku } }) => {
    store.removeFromCart(session(), sku)
  })
