// storefront, read-only: ?q='s results as cards. the search itself (the query and its results as agents see them) is
// the page's state (usePageState())
import { card } from '../../lib/listing'
import { loadSearch } from '../../lib/search'

export default defineEventHandler((event) => {
  const q = getQuery(event).q
  const { search } = loadSearch(typeof q === 'string' ? q.trim() : '')
  return { results: search.results.map(card) }
})
