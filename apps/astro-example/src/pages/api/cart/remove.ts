// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { getSessionId } from '@/lib/session'
import { attempt, form, json } from '../_respond'

export const prerender = false

const input = z.object({ sku: z.string() })

// POST: apps/example's removeItem
export const POST: APIRoute = async ({ request, cookies }) => {
  const data = await form(request, input, 'Which SKU?')
  if (data instanceof Response) return data
  const sid = getSessionId(cookies)
  if (!sid) return json({ error: 'No session' }, 401)
  return attempt(() => {
    store.removeFromCart(sid, data.sku)
    return json({ count: store.cartCount(sid) })
  })
}
