// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { assertSameOrigin, attempt, readForm } from '../../lib/respond'
import { getSessionId } from '../../lib/session'

const input = z.object({ sku: z.string() })

// apps/example's removeItem
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const { sku } = await readForm(event, input, 'Which SKU?')
  const sid = getSessionId(event)
  if (!sid) throw createError({ statusCode: 401, statusMessage: 'No session' })
  attempt(() => store.removeFromCart(sid, sku))
  return { count: store.cartCount(sid) }
})
