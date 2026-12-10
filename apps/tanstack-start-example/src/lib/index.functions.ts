import { createServerFn } from '@tanstack/react-start'
import { loadCategories, loadHomeContent } from './content'
import { card, loadIndex } from './listing'

// stock changes as orders come in, so the list loads per request
// seam (P1-graph): loadIndex is what the index's defineState returns; the rest is storefront copy
export const getIndex = createServerFn().handler(() => ({
  products: loadIndex().products.map(card),
  categories: loadCategories().map(({ name, blurb, products: [first] }) => ({
    name,
    blurb,
    slug: first!.slug,
  })),
  ...loadHomeContent(),
}))
