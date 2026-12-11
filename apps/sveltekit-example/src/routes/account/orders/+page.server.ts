import { loadOrders } from '#lib/server/orders.ts'
import { getSessionId } from '#lib/server/session.ts'
import type { PageServerLoad } from './$types'

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

// loadOrders is what the orders page's state.server.ts returns
// the time is formatted here, on the server, as apps/example's server component does, so hydration can't disagree
export const load: PageServerLoad = ({ cookies }) => {
  const { orders } = loadOrders(getSessionId(cookies))
  return {
    orders: orders.map((order) => ({ ...order, placed: date.format(new Date(order.placedAt)) })),
  }
}
