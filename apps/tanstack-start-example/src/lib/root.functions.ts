import { createServerFn } from '@tanstack/react-start'
import { cartCount } from '@affordances/example-store/store'
import { loadCategories } from './content'
import { getSessionId } from './session'

// what every page shows: the header's cart count, and the categories in the header and footer.
// router.invalidate() after a cart change reloads it
export const getShell = createServerFn().handler(() => ({
  cartCount: cartCount(getSessionId()),
  categories: loadCategories(),
}))
