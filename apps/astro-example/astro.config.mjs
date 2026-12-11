import { md } from '@affordances/md/astro'
import { listProducts } from '@affordances/example-store/store'
import node from '@astrojs/node'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// astro's defaults: every page prerenders at build. src/pages/api/* and the per-session pages (cart, checkout,
// orders) opt out, so the node adapter serves those on demand, and the prerendered pages and 404 from dist/client.
// md writes each prerendered page's markdown twin at build, and answers the on-demand pages' at request time
const products = () => listProducts().map((product) => `/products/${product.slug}`)

export default defineConfig({
  // llms.txt's links
  site: 'http://localhost:3003',
  server: { port: 3003 },
  adapter: node({ mode: 'standalone' }),
  integrations: [
    react(),
    md({
      llms: {
        txt: {
          summary:
            'Studio goods in small runs. A demo store that agents can operate: nothing ships.',
          sections: (_, routes) => [
            { title: 'Pages', pages: routes },
            { title: 'Products', pages: products() },
          ],
        },
        full: { pages: (_, routes) => [...routes, ...products()] },
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
})
