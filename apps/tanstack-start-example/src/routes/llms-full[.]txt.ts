import { createLlmsFullHandler } from '@affordances/md/tanstack-start'
import { listProducts } from '@affordances/example-store/store'
import { createFileRoute } from '@tanstack/react-router'

const llmsFull = createLlmsFullHandler({
  pages: (_, routes) => [
    ...routes,
    ...listProducts().map((product) => `/products/${product.slug}`),
  ],
})

export const Route = createFileRoute('/llms-full.txt')({
  server: { handlers: { GET: ({ request }) => llmsFull(request) } },
})
