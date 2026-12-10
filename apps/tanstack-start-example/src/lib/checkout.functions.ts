import { createServerFn } from '@tanstack/react-start'
import { loadCheckout } from './cart'
import { getSessionId } from './session'

// the checkout's loader: loadCheckout, as routes/-checkout.state.ts's defineState returns it. a person's order goes
// through the client in UI mode (routes/-checkout.actions.ts), which follows its redirect to the orders
export const getCheckout = createServerFn().handler(() => loadCheckout(getSessionId()))
