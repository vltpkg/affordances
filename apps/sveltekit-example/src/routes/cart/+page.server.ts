import { formAction } from '@affordances/sveltekit'
import * as store from '@affordances/example-store/store'
import { loadCart } from '#lib/server/cart.ts'
import { card, listing } from '#lib/server/listing.ts'
import { getSessionId } from '#lib/server/session.ts'
import { removeItem, updateQuantity } from './actions.server.ts'
import type { Actions, PageServerLoad } from './$types'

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

// the cart's forms run its actions (actions.server.ts) as a person's own calls, with JavaScript on or off
export const actions: Actions = {
  updateQuantity: formAction(updateQuantity),
  removeItem: formAction(removeItem),
}
