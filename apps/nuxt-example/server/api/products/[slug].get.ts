// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { loadProductContent } from '../../lib/content'
import { card, listing } from '../../lib/listing'
import { loadProduct } from '../../lib/product'
import { getSessionId } from '../../lib/session'

// the product page's state, plus its storefront copy
export default defineEventHandler((event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const product = store.getProduct(slug)
  const state = loadProduct(slug, getSessionId(event))
  if (!product || !state) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  // the price and the related products follow stock, so they load with the page too
  return {
    ...state,
    price: listing(product).price,
    related: related(slug).map(listing).map(card),
    ...loadProductContent(slug),
  }
})
