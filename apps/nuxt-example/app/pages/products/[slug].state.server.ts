import { AffordancesError } from '@affordances/nuxt/runtime'
import { defineState } from '../../../server/lib/affordances'
import { loadProduct } from '../../../server/lib/product'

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
