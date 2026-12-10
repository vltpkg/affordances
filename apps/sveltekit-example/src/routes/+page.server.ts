import { loadCategories, loadHomeContent } from '#lib/server/content.ts'
import { card, loadIndex } from '#lib/server/listing.ts'
import type { PageServerLoad } from './$types'

// stock changes as orders come in, so the list loads per request
// seam (P3-graph): loadIndex is what the index's defineState returns; the rest is storefront copy
export const load: PageServerLoad = () => ({
  products: loadIndex().products.map(card),
  categories: loadCategories().map(({ name, blurb, products: [first] }) => ({
    name,
    blurb,
    slug: first!.slug,
  })),
  ...loadHomeContent(),
})
