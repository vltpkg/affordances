// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { ensureSession } from '@/lib/session'
import { attempt, form, json } from '../_respond'

export const prerender = false

const input = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
})

// POST: apps/example's addToCart, without its guard's wording; starts a session if there is none
export const POST: APIRoute = async ({ request, cookies }) => {
  const data = await form(request, input, 'Pick a variant and a quantity from 1 to 10')
  if (data instanceof Response) return data
  const sid = ensureSession(cookies)
  return attempt(() => {
    store.addToCart(sid, data.sku, data.quantity)
    return json({ count: store.cartCount(sid) })
  })
}
