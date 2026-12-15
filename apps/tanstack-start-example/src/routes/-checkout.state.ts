import { defineState } from '@/lib/affordances'
import { loadCheckout } from '@/lib/cart'

export default defineState(({ ctx }) => loadCheckout(ctx.session?.id ?? null), {
  description: 'The cart to be ordered; placeOrder places it after the person confirms',
})
