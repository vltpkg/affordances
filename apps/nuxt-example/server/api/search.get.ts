// shell scaffolding: P4-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { card } from '../lib/listing'
import { loadSearch } from '../lib/search'

// ?q=: the search page's results. apps/example also has a 'search' defineAction for agents
// (results with variants), which a person's form doesn't use
export default defineEventHandler((event) => {
  const q = getQuery(event).q
  const { search } = loadSearch(typeof q === 'string' ? q.trim() : '')
  return { search: { ...search, results: search.results.map(card) } }
})
