import { formatPrice, getOrders } from '@affordances/example-store/store'

// seam (P2-graph): the orders page's defineState returns this
export const loadOrders = (sid: string | null) => ({
  orders: getOrders(sid).map((order) => ({
    id: order.id,
    placedAt: order.placedAt,
    items: order.items.map(({ name, variant, quantity }) => ({ name, variant, quantity })),
    total: formatPrice(order.total),
  })),
})
