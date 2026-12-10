import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { related } from '@affordances/example-store/content'
import * as store from '@affordances/example-store/store'
import { loadProductContent } from './content'
import { card, listing } from './listing'
import { loadProduct } from './product'
import { ensureSession, getSessionId } from './session'

// seam (P1-graph): loadProduct is what the product page's defineState returns; the rest is storefront copy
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

const addToCartInput = z.object({
  sku: z.string(),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
})

// seam (P1-graph): this server function becomes defineAction 'addToCart', with its stock guard and effects: ['cart']
export const addToCart = createServerFn({ method: 'POST' })
  .validator((data: FormData) => addToCartInput.parse(Object.fromEntries(data)))
  .handler(({ data: { sku, quantity } }) => {
    store.addToCart(ensureSession(), sku, quantity)
  })
