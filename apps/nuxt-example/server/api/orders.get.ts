// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { loadOrders } from '../lib/orders'
import { getSessionId } from '../lib/session'

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

// the person's orders; the time is formatted here, on the server, as apps/example's server component does,
// so hydration can't disagree
export default defineEventHandler((event) => {
  const { orders } = loadOrders(getSessionId(event))
  return {
    orders: orders.map((order) => ({ ...order, placed: date.format(new Date(order.placedAt)) })),
  }
})
