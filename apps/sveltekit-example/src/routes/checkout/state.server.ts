import { defineState } from '#lib/affordances.ts'
import { loadCheckout } from '#lib/server/cart.ts'

export default defineState(({ ctx }) => loadCheckout(ctx.session?.id ?? null), {
  description: 'The cart to be ordered; placeOrder places it after the person confirms',
})
