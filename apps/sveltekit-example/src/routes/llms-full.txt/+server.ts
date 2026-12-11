import { createLlmsFullHandler } from '@affordances/md/sveltekit'
import { listProducts } from '@affordances/example-store/store'

export const GET = createLlmsFullHandler({
  pages: (_, routes) => [
    ...routes,
    ...listProducts().map((product) => `/products/${product.slug}`),
  ],
})
