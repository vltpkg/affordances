import { createServerFn } from '@tanstack/react-start'
import { card } from './listing'
import { loadSearch } from './search'

// seam (P1-graph): loadSearch is what the search page's defineState returns; apps/example also
// has a 'search' defineAction for agents (results with variants), which a person's form doesn't use
export const getSearch = createServerFn()
  .validator((query: string) => query)
  .handler(({ data: query }) => {
    const { search } = loadSearch(query)
    return { search: { ...search, results: search.results.map(card) } }
  })
