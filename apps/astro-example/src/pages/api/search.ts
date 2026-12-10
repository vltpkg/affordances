// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import { card } from '@/lib/listing'
import { loadSearch } from '@/lib/search'
import { json } from './_respond'

export const prerender = false

// GET ?q=: the search page's results; the page is prerendered, so it can't read the query itself
export const GET: APIRoute = ({ url }) => {
  const { search } = loadSearch(url.searchParams.get('q')?.trim() ?? '')
  return json({ search: { ...search, results: search.results.map(card) } })
}
