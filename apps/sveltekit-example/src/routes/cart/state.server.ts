import { defineState } from '#lib/affordances.ts'
import { loadCart } from '#lib/server/cart.ts'

export default defineState(({ ctx }) => loadCart(ctx.session?.id ?? null), {
  description: 'The cart: items, quantities and subtotal',
  nav: ({ cart }) => (cart.count ? [{ to: '/checkout', label: 'Checkout' }] : []),
})
