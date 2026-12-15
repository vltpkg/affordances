import { listProducts } from '@affordances/example-store/store'
import { createLlmsFullHandler } from '@affordances/md/astro/llms'

export const prerender = false

export const GET = createLlmsFullHandler({
  pages: (_, routes) => [
    ...routes,
    ...listProducts().map((product) => `/products/${product.slug}`),
  ],
})
