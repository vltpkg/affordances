import { card } from '#lib/server/listing.ts'
import { loadSearch } from '#lib/server/search.ts'
import type { PageServerLoad } from './$types'

// seam (P3-graph): loadSearch is what the search page's defineState returns; apps/example also
// has a 'search' defineAction for agents (results with variants), which a person's form doesn't use
export const load: PageServerLoad = ({ url }) => {
  const { search } = loadSearch(url.searchParams.get('q')?.trim() ?? '')
  return { search: { ...search, results: search.results.map(card) } }
}
