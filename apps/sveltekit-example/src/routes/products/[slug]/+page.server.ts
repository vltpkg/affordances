import { error } from '@sveltejs/kit'
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { loadProductContent } from '#lib/server/content.ts'
import { card, listing } from '#lib/server/listing.ts'
import { loadProduct } from '#lib/server/product.ts'
import { getSessionId } from '#lib/server/session.ts'
import { formAction } from '@affordances/sveltekit'
import { addToCart } from './actions.server.ts'
import type { Actions, PageServerLoad } from './$types'

// the rest is storefront copy beside the product's state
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

// the purchase form runs addToCart (actions.server.ts) as the person's own call, with JavaScript on or off
export const actions: Actions = { addToCart: formAction(addToCart) }
