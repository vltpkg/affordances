import { AffordancesError } from '@affordances/sveltekit'
import { defineState } from '#lib/affordances.ts'
import { loadProduct } from '#lib/server/product.ts'

export default defineState(
  ({ params, ctx }) => {
    const state = loadProduct(String(params.slug), ctx.session?.id ?? null)
    if (!state) throw new AffordancesError('not_found', `No product at ${params.slug}`)
    return state
  },
  {
    description: 'One product: its variants (SKUs), prices and stock, and the cart count',
    nav: ({ cart }) => (cart.count ? [{ to: '/cart', label: 'Cart' }] : []),
  },
)
