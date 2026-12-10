import { createServerFn } from '@tanstack/react-start'
import { loadOrders } from './orders'
import { getSessionId } from './session'

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

// seam (P1-graph): loadOrders is what the orders page's defineState returns
// the time is formatted here, on the server, as apps/example's server component does, so hydration can't disagree
export const getOrders = createServerFn().handler(() => {
  const { orders } = loadOrders(getSessionId())
  return {
    orders: orders.map((order) => ({ ...order, placed: date.format(new Date(order.placedAt)) })),
  }
})
