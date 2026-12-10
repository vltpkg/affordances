// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import * as store from '@affordances/example-store/store'
import { loadCart } from '@/lib/cart'
import { card, listing } from '@/lib/listing'
import { getSessionId } from '@/lib/session'
import { json } from './_respond'

export const prerender = false

// GET: the cart page's and checkout's state, plus the upsell; the header reads its count
export const GET: APIRoute = ({ cookies }) => {
  const state = loadCart(getSessionId(cookies))
  // what isn't in the cart yet and can still be bought
  const inCart = state.cart.items.map((item) => item.href)
  const upsell = store
    .listProducts()
    .map(listing)
    .filter((p) => p.inStock && !inCart.includes(p.href))
    .slice(0, 4)
    .map(card)
  return json({ ...state, upsell })
}
