import { cartCount } from '@affordances/example-store/store'
import { loadCategories } from '#lib/server/content.ts'
import { getSessionId } from '#lib/server/session.ts'
import type { LayoutServerLoad } from './$types'

// what every page shows: the header's cart count, and the categories in the header and footer.
// kit reruns it after a form action, so the count follows the cart
export const load: LayoutServerLoad = ({ cookies }) => ({
  cartCount: cartCount(getSessionId(cookies)),
  categories: loadCategories(),
})
