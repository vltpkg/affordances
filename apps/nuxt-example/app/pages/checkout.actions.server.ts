import { redirect } from '@affordances/nuxt/runtime'
import { z } from 'zod'
import * as store from '@affordances/example-store/store'
import { attempt, defineAction } from '../../server/lib/affordances'
import checkout from './checkout.state.server'

export const placeOrder = defineAction({
  name: 'placeOrder',
  // the page's own button calls it
  ui: true,
  description:
    'Place an order for everything in the cart. Reserves the stock and empties the cart. Nothing ships: this is a demo store.',
  input: z.object({}),
  state: checkout,
  expose: 'confirm',
  requires: 'The cart has items, and all of them are in stock',
  guard: ({ state }) => {
    const { items, count } = state.cart
    if (!count) return 'Your cart is empty'
    const short = items.find((i) => i.quantity > i.stock)
    return !short || `Only ${short.stock} left of ${short.name}`
  },
  summary: ({ state }) =>
    `Place an order for ${state.cart.count} ${state.cart.count === 1 ? 'item' : 'items'} totalling ${state.cart.subtotal}`,
  effects: ['cart'],
  run: (_, ctx) => {
    if (!ctx.session) throw new Error('No session')
    attempt(() => store.placeOrder(ctx.session!.id))
    redirect('/account/orders')
  },
  message: () => 'Order placed. It is listed under your orders.',
})
