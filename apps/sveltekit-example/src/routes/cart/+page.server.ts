import { fail } from '@sveltejs/kit'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { attempt, parse } from '#lib/server/actions.ts'
import { loadCart } from '#lib/server/cart.ts'
import { card, listing } from '#lib/server/listing.ts'
import { getSessionId } from '#lib/server/session.ts'
import type { Actions, PageServerLoad } from './$types'

// seam (P3-graph): loadCart is what the cart's defineState returns
export const load: PageServerLoad = ({ cookies }) => {
  const state = loadCart(getSessionId(cookies))
  // what isn't in the cart yet and can still be bought
  const inCart = state.cart.items.map((item) => item.href)
  const upsell = store
    .listProducts()
    .map(listing)
    .filter((p) => p.inStock && !inCart.includes(p.href))
    .slice(0, 4)
    .map(card)
  return { ...state, upsell }
}

const updateQuantityInput = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(0).max(10),
})
const removeItemInput = z.object({ sku: z.string() })

// shell scaffolding: P3-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
export const actions: Actions = {
  // seam (P3-graph): defineAction 'updateQuantity', with its stock guard and effects: ['cart']; 0 removes the line
  updateQuantity: async ({ request, cookies }) => {
    const input = await parse(request, updateQuantityInput, 'A quantity from 0 to 10')
    if (!input.ok) return input.failure
    const { sku, quantity } = input.data
    const sid = getSessionId(cookies)
    if (!sid) return fail(401, { error: 'No session' })
    return attempt(() => store.setQuantity(sid, sku, quantity))
  },
  // seam (P3-graph): defineAction 'removeItem', with effects: ['cart']
  removeItem: async ({ request, cookies }) => {
    const input = await parse(request, removeItemInput, 'Which SKU?')
    if (!input.ok) return input.failure
    const sid = getSessionId(cookies)
    if (!sid) return fail(401, { error: 'No session' })
    return attempt(() => store.removeFromCart(sid, input.data.sku))
  },
}
