import { createLlmsTxtHandler } from '@affordances/md/tanstack-start'
import { listProducts } from '@affordances/example-store/store'
import { createFileRoute } from '@tanstack/react-router'

// the site index names every route; the product pages behind /products/$slug come from the catalog
const llmsTxt = createLlmsTxtHandler({
  summary: 'Studio goods in small runs. A demo store that agents can operate: nothing ships.',
  sections: (_, routes) => [
    { title: 'Pages', pages: routes },
    { title: 'Products', pages: listProducts().map((product) => `/products/${product.slug}`) },
  ],
})

export const Route = createFileRoute('/llms.txt')({
  server: { handlers: { GET: ({ request }) => llmsTxt(request) } },
})
