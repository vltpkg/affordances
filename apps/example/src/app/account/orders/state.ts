import { defineState } from '@/lib/affordances'
import { formatPrice, getOrders } from '@affordances/example-store/store'

export const loadOrders = (sid: string | null) => ({
  orders: getOrders(sid).map((order) => ({
    id: order.id,
    placedAt: order.placedAt,
    items: order.items.map(({ name, variant, quantity }) => ({ name, variant, quantity })),
    total: formatPrice(order.total),
  })),
})

export default defineState(({ ctx }) => loadOrders(ctx.session?.id ?? null), {
  description: 'Orders placed in this session, newest first, with items and totals',
})
