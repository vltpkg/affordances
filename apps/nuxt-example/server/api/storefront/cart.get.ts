// storefront, read-only: the cart page's upsell, what isn't in the cart yet and can still be bought. the cart itself is
// the page's state (usePageState())
import * as store from '@affordances/example-store/store'
import { loadCart } from '../../lib/cart'
import { card, listing } from '../../lib/listing'
import { getSessionId } from '../../lib/session'

export default defineEventHandler((event) => {
  const inCart = loadCart(getSessionId(event)).cart.items.map((item) => item.href)
  return {
    upsell: store
      .listProducts()
      .map(listing)
      .filter((p) => p.inStock && !inCart.includes(p.href))
      .slice(0, 4)
      .map(card),
  }
})
