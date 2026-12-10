import { redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import * as store from '@affordances/example-store/store'
import { loadCheckout } from './cart'
import { getSessionId } from './session'

// seam (P1-graph): this server function becomes the checkout's defineState
export const getCheckout = createServerFn().handler(() => loadCheckout(getSessionId()))

// seam (P1-graph): this server function becomes defineAction 'placeOrder' with expose: 'confirm';
// a person's own submit needs no dialog, so here it just runs, then goes to the orders as apps/example does
export const placeOrder = createServerFn({ method: 'POST' }).handler(() => {
  const sid = getSessionId()
  if (!sid) throw new Error('No session')
  store.placeOrder(sid)
  throw redirect({ to: '/account/orders' })
})
