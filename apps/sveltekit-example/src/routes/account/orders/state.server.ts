import { defineState } from '#lib/affordances.ts'
import { loadOrders } from '#lib/server/orders.ts'

export default defineState(({ ctx }) => loadOrders(ctx.session?.id ?? null), {
  description: 'Orders placed in this session, newest first, with items and totals',
})
