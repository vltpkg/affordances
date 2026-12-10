// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import * as store from '@affordances/example-store/store'
import { loadOrders } from '@/lib/orders'
import { getSessionId } from '@/lib/session'
import { z } from 'zod'
import { attempt, form, json } from './_respond'

export const prerender = false

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

// GET: the person's orders, the time formatted here as apps/example's server component does
export const GET: APIRoute = ({ cookies }) => {
  const { orders } = loadOrders(getSessionId(cookies))
  return json({
    orders: orders.map((order) => ({ ...order, placed: date.format(new Date(order.placedAt)) })),
  })
}

// POST: apps/example's placeOrder. a person's own submit needs no confirm dialog;
// the island goes to /account/orders after, as apps/example's redirect does
export const POST: APIRoute = async ({ request, cookies }) => {
  const data = await form(request, z.object({}), 'No input')
  if (data instanceof Response) return data
  const sid = getSessionId(cookies)
  if (!sid) return json({ error: 'Your cart is empty' }, 409)
  return attempt(() => {
    const order = store.placeOrder(sid)
    return json({ id: order.id, count: 0 })
  })
}
