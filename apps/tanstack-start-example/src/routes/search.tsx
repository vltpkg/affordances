import { createFileRoute } from '@tanstack/react-router'
import { ProductList } from '@/components/product-list'
import { SearchForm } from '@/components/search-form'
import { getSearch } from '@/lib/search.functions'

const Page = () => {
  const { search } = Route.useLoaderData()
  const count = search.results.length
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      <SearchForm key={search.query} defaultValue={search.query} className="mt-6 sm:w-80" />
      {search.query && (
        <p className="mt-8 text-sm text-muted-foreground" aria-live="polite">
          {count ? `${count} ${count === 1 ? 'result' : 'results'}` : 'No results'} for “
          {search.query}”
        </p>
      )}
      {count > 0 && <ProductList products={search.results} className="mt-4" />}
    </>
  )
}

export const Route = createFileRoute('/search')({
  // ?q= is free text; a value the router parses as json (say ?q=123) comes back as a string
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    search.q === undefined ? {} : { q: String(search.q) },
  loaderDeps: ({ search }) => ({ q: search.q?.trim() ?? '' }),
  loader: ({ deps }) => getSearch({ data: deps.q }),
  head: () => ({ meta: [{ title: 'Search · Acme Store' }] }),
  component: Page,
})
