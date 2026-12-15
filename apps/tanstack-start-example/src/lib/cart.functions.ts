import { createServerFn } from '@tanstack/react-start'
import * as store from '@affordances/example-store/store'
import { loadCart } from './cart'
import { card, listing } from './listing'
import { getSessionId } from './session'

// the cart's loader: loadCart, as routes/-cart.state.ts's defineState returns it, plus the upsell. a person's
// changes go through the client in UI mode (routes/-cart.actions.ts)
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
