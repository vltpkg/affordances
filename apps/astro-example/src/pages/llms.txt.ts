import { listProducts } from '@affordances/example-store/store'
import { createLlmsTxtHandler } from '@affordances/md/astro/llms'

// on demand, as most of this store's pages are: each renders in process, with its text, and the links name the origin
// asked. the prerendered about page is linked without its text. the product pages behind /products/[slug] come from
// the catalog
export const prerender = false

export const GET = createLlmsTxtHandler({
  summary: 'Studio goods in small runs. A demo store that agents can operate: nothing ships.',
  sections: (_, routes) => [
    { title: 'Pages', pages: routes },
    { title: 'Products', pages: listProducts().map((product) => `/products/${product.slug}`) },
  ],
})
