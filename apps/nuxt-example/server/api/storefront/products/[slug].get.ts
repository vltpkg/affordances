// storefront, read-only: the product page's copy, its price and the related products as cards. the product itself (its
// variants, stock, what's in the cart) is the page's state (usePageState())
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { loadProductContent } from '../../../lib/content'
import { card, listing } from '../../../lib/listing'

export default defineEventHandler((event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const product = store.getProduct(slug)
  if (!product) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  // the price and the related products follow stock, so they load with the page
  return {
    price: listing(product).price,
    related: related(slug).map(listing).map(card),
    ...loadProductContent(slug),
  }
})
