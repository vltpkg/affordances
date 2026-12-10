// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { assertSameOrigin, attempt, readForm } from '../../lib/respond'
import { ensureSession } from '../../lib/session'

const input = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
})

// apps/example's addToCart, without its guard's wording; starts a session if there is none
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  const { sku, quantity } = await readForm(
    event,
    input,
    'Pick a variant and a quantity from 1 to 10',
  )
  const sid = ensureSession(event)
  attempt(() => store.addToCart(sid, sku, quantity))
  return { count: store.cartCount(sid) }
})
