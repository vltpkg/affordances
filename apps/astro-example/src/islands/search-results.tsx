import { useEffect, useState, useSyncExternalStore } from 'react'
import { ProductList } from '@/components/product-list'
import { SearchForm } from '@/components/search-form'
import type { Card } from '@/lib/listing'
import { search } from '@/lib/shell-api'

// a search is a new document, so the query never changes under the page
const subscribe = () => () => {}

// the page is prerendered, so it can't read ?q=; this reads location.search once hydrated
export const SearchResults = () => {
  const params = useSyncExternalStore(
    subscribe,
    () => location.search,
    () => null,
  )
  const query = params === null ? null : (new URLSearchParams(params).get('q')?.trim() ?? '')
  const [results, setResults] = useState<{ query: string; products: Card[] } | null>(null)

  useEffect(() => {
    if (!query) return
    search(query).then(
      (page) => setResults({ query, products: page.search.results }),
      () => setResults({ query, products: [] }),
    )
  }, [query])

  const shown = query && results?.query === query ? results.products : null
  const count = shown?.length ?? 0
  return (
    <>
      {/* the key remounts the form with the query once it's known */}
      <SearchForm key={query ?? ''} defaultValue={query ?? ''} className="mt-6 sm:w-80" />
      {query && shown && (
        <p className="mt-8 text-sm text-muted-foreground" aria-live="polite">
          {count ? `${count} ${count === 1 ? 'result' : 'results'}` : 'No results'} for “{query}”
        </p>
      )}
      {count > 0 && <ProductList products={shown!} className="mt-4" />}
    </>
  )
}
