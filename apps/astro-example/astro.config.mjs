import node from '@astrojs/node'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// astro's defaults: every page prerenders at build. only src/pages/api/* opts out, so the node
// adapter serves those on demand, and the prerendered pages and 404 from dist/client
export default defineConfig({
  server: { port: 3003 },
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
})
