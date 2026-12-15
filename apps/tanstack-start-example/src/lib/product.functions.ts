import { createServerFn } from '@tanstack/react-start'
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { loadProductContent } from './content'
import { card, listing } from './listing'
import { loadProduct } from './product'
import { getSessionId } from './session'

// the page's loader: loadProduct, as routes/products/-$slug.state.ts's defineState returns it, plus storefront copy.
// a person's add goes through the client in UI mode (routes/products/-$slug.actions.ts)
export const getProductPage = createServerFn()
  .validator((slug: string) => slug)
  .handler(({ data: slug }) => {
    const product = store.getProduct(slug)
    const state = loadProduct(slug, getSessionId())
    if (!product || !state) return null
    // the price and the related products follow stock, so they load with the page too
    return {
      ...state,
      price: listing(product).price,
      related: related(slug).map(listing).map(card),
      ...loadProductContent(slug),
    }
  })
