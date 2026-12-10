// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { assertSameOrigin, attempt, readForm } from '../lib/respond'
import { getSessionId } from '../lib/session'

// apps/example's placeOrder. a person's own submit needs no confirm dialog;
// the page goes to /account/orders after, as apps/example's redirect does
export default defineEventHandler(async (event) => {
  assertSameOrigin(event)
  await readForm(event, z.object({}), 'No input')
  const sid = getSessionId(event)
  if (!sid) throw createError({ statusCode: 409, statusMessage: 'Your cart is empty' })
  const order = attempt(() => store.placeOrder(sid))
  return { id: order.id, count: 0 }
})
