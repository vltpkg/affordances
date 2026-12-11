import { listProducts } from '@affordances/example-store/store'
import { createLlmsFullHandler } from '@affordances/md/nuxt/server'

export default createLlmsFullHandler({
  pages: (_, routes) => [
    ...routes,
    ...listProducts().map((product) => `/products/${product.slug}`),
  ],
})
