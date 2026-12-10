// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { loadCategories, loadHomeContent } from '../lib/content'
import { card, loadIndex } from '../lib/listing'

// stock changes as orders come in, so the list loads per request
// seam (P4-graph): loadIndex is what the index's defineState returns; the rest is storefront copy
export default defineEventHandler(() => ({
  products: loadIndex().products.map(card),
  categories: loadCategories().map(({ name, blurb, products: [first] }) => ({
    name,
    blurb,
    slug: first!.slug,
  })),
  ...loadHomeContent(),
}))
