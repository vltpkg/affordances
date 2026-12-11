import { affordances } from '@affordances/astro/integration'
import { md } from '@affordances/md/astro'
import node from '@astrojs/node'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// astro's defaults: every page prerenders at build. the pages with a graph (index, search, products, cart, checkout,
// orders) and src/pages/api/* opt out, so the node adapter serves those on demand, and the prerendered pages and 404
// from dist/client. md writes each prerendered page's markdown twin at build, and answers the on-demand pages' at
// request time. affordances() answers each graph page's graph and action calls at its own url
export default defineConfig({
  // the url the prerendered pages' twins link to, written at build, and the site's own origin, which a page's own
  // calls (ui mode) must come from. AFFORDANCES_ORIGIN, where a deploy sets it, comes first
  site: 'http://localhost:3003',
  server: { port: 3003 },
  adapter: node({ mode: 'standalone' }),
  integrations: [
    react(),
    affordances({ name: 'Acme Store' }),
    // llms.txt and llms-full.txt are src/pages' own, on demand, since most pages render on demand
    md(),
  ],
  vite: { plugins: [tailwindcss()] },
})
