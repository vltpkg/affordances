import { defineState } from '../../../server/lib/affordances'
import { loadOrders } from '../../../server/lib/orders'

export default defineState(({ ctx }) => loadOrders(ctx.session?.id ?? null), {
  description: 'Orders placed in this session, newest first, with items and totals',
})
