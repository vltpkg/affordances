import { formAction } from '@affordances/sveltekit'
import { loadCheckout } from '#lib/server/cart.ts'
import { getSessionId } from '#lib/server/session.ts'
import { placeOrder } from './actions.server.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = ({ cookies }) => loadCheckout(getSessionId(cookies))

// the checkout's form runs placeOrder (actions.server.ts) as the person's own call: no confirm dialog for one's own
// submit, and its redirect to the orders is kit's 303
export const actions: Actions = { placeOrder: formAction(placeOrder) }
