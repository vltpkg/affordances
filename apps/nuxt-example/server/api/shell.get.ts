// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { cartCount } from '@affordances/example-store/store'
import { loadCategories } from '../lib/content'
import { getSessionId } from '../lib/session'

// what every page shows: the header's cart count, and the categories in the header and footer.
// refreshNuxtData() after a cart change refetches it
export default defineEventHandler((event) => ({
  cartCount: cartCount(getSessionId(event)),
  categories: loadCategories(),
}))
