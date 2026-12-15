import { listProducts } from '@affordances/example-store/store'
import { createLlmsTxtHandler } from '@affordances/md/nuxt/server'

// on demand: every page renders in process with its text, the prerendered about page from its static file. the site
// index names every route; the product pages behind /products/[slug] come from the catalog
export default createLlmsTxtHandler({
  summary: 'Studio goods in small runs. A demo store that agents can operate: nothing ships.',
  sections: (_, routes) => [
    { title: 'Pages', pages: routes },
    { title: 'Products', pages: listProducts().map((product) => `/products/${product.slug}`) },
  ],
})
