// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import * as store from '@affordances/example-store/store'
import { loadCart } from '../lib/cart'
import { card, listing } from '../lib/listing'
import { getSessionId } from '../lib/session'

// the cart page's and checkout's state, plus the upsell
export default defineEventHandler((event) => {
  const state = loadCart(getSessionId(event))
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
