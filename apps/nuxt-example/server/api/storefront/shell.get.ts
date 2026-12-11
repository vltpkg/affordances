// storefront, read-only: what every page's frame shows, the header's cart count and the categories in the header and
// footer. it reads the session and never starts one; refreshNuxtData() after a call refetches it
import { cartCount } from '@affordances/example-store/store'
import { loadCategories } from '../../lib/content'
import { getSessionId } from '../../lib/session'

export default defineEventHandler((event) => ({
  cartCount: cartCount(getSessionId(event)),
  categories: loadCategories(),
}))
