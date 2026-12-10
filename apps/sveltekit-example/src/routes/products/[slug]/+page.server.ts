import { error } from '@sveltejs/kit'
import { z } from 'zod'
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { attempt, parse } from '#lib/server/actions.ts'
import { loadProductContent } from '#lib/server/content.ts'
import { card, listing } from '#lib/server/listing.ts'
import { loadProduct } from '#lib/server/product.ts'
import { ensureSession, getSessionId } from '#lib/server/session.ts'
import type { Actions, PageServerLoad } from './$types'

// seam (P3-graph): loadProduct is what the product page's defineState returns; the rest is storefront copy
export const load: PageServerLoad = ({ params, cookies }) => {
  const product = store.getProduct(params.slug)
  const state = loadProduct(params.slug, getSessionId(cookies))
  if (!product || !state) error(404, 'Not found')
  // the price and the related products follow stock, so they load with the page too
  return {
    ...state,
    price: listing(product).price,
    related: related(params.slug).map(listing).map(card),
    ...loadProductContent(params.slug),
  }
}

const addToCartInput = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
})

// shell scaffolding: P3-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
// seam (P3-graph): addToCart becomes defineAction 'addToCart', with its stock guard and effects: ['cart']
export const actions: Actions = {
  addToCart: async ({ request, cookies }) => {
    const input = await parse(request, addToCartInput, 'Pick a variant and a quantity from 1 to 10')
    if (!input.ok) return input.failure
    const { sku, quantity } = input.data
    const sid = ensureSession(cookies)
    return attempt(() => store.addToCart(sid, sku, quantity))
  },
}
