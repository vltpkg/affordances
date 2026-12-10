// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { assertSameOrigin, attempt, readForm } from '../../lib/respond'
import { getSessionId } from '../../lib/session'

const input = z.object({ sku: z.string(), quantity: z.coerce.number().int().min(0).max(10) })

// apps/example's updateQuantity; 0 removes the line
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const { sku, quantity } = await readForm(event, input, 'A quantity from 0 to 10')
  const sid = getSessionId(event)
  if (!sid) throw createError({ statusCode: 401, statusMessage: 'No session' })
  attempt(() => store.setQuantity(sid, sku, quantity))
  return { count: store.cartCount(sid) }
})
