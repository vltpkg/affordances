// storefront, read-only: the index's copy, the products as cards, and the categories. the index's state (its graph,
// usePageState()) is the product listing agents see
import { loadCategories, loadHomeContent } from '../../lib/content'
import { card, loadIndex } from '../../lib/listing'

// stock changes as orders come in, so the cards load per request
export default defineEventHandler(() => ({
  products: loadIndex().products.map(card),
  categories: loadCategories().map(({ name, blurb, products: [first] }) => ({
    name,
    blurb,
    slug: first!.slug,
  })),
  ...loadHomeContent(),
}))
