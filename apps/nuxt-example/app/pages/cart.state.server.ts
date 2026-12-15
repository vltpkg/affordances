import { defineState } from '../../server/lib/affordances'
import { loadCart } from '../../server/lib/cart'

export default defineState(({ ctx }) => loadCart(ctx.session?.id ?? null), {
  description: 'The cart: items, quantities and subtotal',
  nav: ({ cart }) => (cart.count ? [{ to: '/checkout', label: 'Checkout' }] : []),
})
