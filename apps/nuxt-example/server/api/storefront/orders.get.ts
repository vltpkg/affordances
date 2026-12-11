// storefront, read-only: each order's time as the page shows it, by order id, formatted on the server, as apps/example's
// server component does, so hydration can't disagree. the orders are the page's state (usePageState())
import { loadOrders } from '../../lib/orders'
import { getSessionId } from '../../lib/session'

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

export default defineEventHandler((event) => ({
  placed: Object.fromEntries(
    loadOrders(getSessionId(event)).orders.map((order) => [
      order.id,
      date.format(new Date(order.placedAt)),
    ]),
  ),
}))
