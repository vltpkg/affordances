import { createLlmsTxtHandler } from '@affordances/md/sveltekit'
import { listProducts } from '@affordances/example-store/store'

// on demand, as most of this store's pages are: each renders in process, with its text. a prerendered page (the about
// page) is linked without its text, since after the build it's a file kit serves over the network

// the site index names every route; the product pages behind /products/[slug] come from the catalog
export const GET = createLlmsTxtHandler({
  summary: 'Studio goods in small runs. A demo store that agents can operate: nothing ships.',
  sections: (_, routes) => [
    { title: 'Pages', pages: routes },
    { title: 'Products', pages: listProducts().map((product) => `/products/${product.slug}`) },
  ],
})
