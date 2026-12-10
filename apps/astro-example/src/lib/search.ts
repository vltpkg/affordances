import { searchProducts } from '@affordances/example-store/store'
import { listing } from './listing'

// seam (P2-graph): the search page's defineState returns this, for ?q=
export const loadSearch = (query: string) => ({
  search: { query, results: searchProducts(query).map(listing) },
})
