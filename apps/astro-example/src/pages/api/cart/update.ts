// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { getSessionId } from '@/lib/session'
import { attempt, form, json } from '../_respond'

export const prerender = false

const input = z.object({ sku: z.string(), quantity: z.coerce.number().int().min(0).max(10) })

// POST: apps/example's updateQuantity; 0 removes the line
export const POST: APIRoute = async ({ request, cookies }) => {
  const data = await form(request, input, 'A quantity from 0 to 10')
  if (data instanceof Response) return data
  const sid = getSessionId(cookies)
  if (!sid) return json({ error: 'No session' }, 401)
  return attempt(() => {
    store.setQuantity(sid, data.sku, data.quantity)
    return json({ count: store.cartCount(sid) })
  })
}
