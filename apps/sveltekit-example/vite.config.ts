import { md } from '@affordances/md/sveltekit/vite'
import { affordances } from '@affordances/sveltekit/vite'
import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// sv create's minimal template, with adapter-node in place of adapter-auto: auto needs a platform to detect,
// and this example builds and serves locally (node build). kit's csrf check is left at its default, on
export default defineConfig({
  server: { port: 3004 },
  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // runes mode for the app, not for libraries; svelte 6 makes it the default
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      adapter: adapter(),
      // only the routes that opt in (prerender = true) are prerendered, without following their links: the footer
      // links to a shop's own pages (shipping, faq and the rest), which the demo doesn't build, as in apps/example.
      // without the crawl, each prerendered page's markdown twin is an entry of its own
      prerender: { crawl: false, entries: ['*', '/pages/about.md'] },
    }),
    md(),
    // each page's graph: the state.server.ts and actions.server.ts in its route's folder
    affordances({ name: 'Acme Store' }),
  ],
})
