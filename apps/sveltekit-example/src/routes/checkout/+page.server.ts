import { fail, redirect } from '@sveltejs/kit'
import * as store from '@affordances/example-store/store'
import { attempt } from '#lib/server/actions.ts'
import { loadCheckout } from '#lib/server/cart.ts'
import { getSessionId } from '#lib/server/session.ts'
import type { Actions, PageServerLoad } from './$types'

// seam (P3-graph): loadCheckout is what the checkout's defineState returns
export const load: PageServerLoad = ({ cookies }) => loadCheckout(getSessionId(cookies))

// shell scaffolding: P3-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
// seam (P3-graph): defineAction 'placeOrder' with expose: 'confirm'; a person's own submit needs no dialog,
// so here it just runs, then goes to the orders as apps/example does
export const actions: Actions = {
  placeOrder: ({ cookies }) => {
    const sid = getSessionId(cookies)
    if (!sid) return fail(409, { error: 'Your cart is empty' })
    const failure = attempt(() => store.placeOrder(sid))
    if (failure) return failure
    redirect(303, '/account/orders')
  },
}
