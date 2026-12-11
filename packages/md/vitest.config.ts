import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// the routes the app's alias would give the handler, the modules md()'s plugins would give tanstack start's, astro's and
// sveltekit's, astro's in-process pipeline, and kit's $app modules: modules the tests fill in, without building dist first
const alias = {
  '@affordances/md/routes': fileURLToPath(new URL('test/markdown-routes.ts', import.meta.url)),
  'virtual:affordances-md/tanstack-start': fileURLToPath(
    new URL('test/tanstack-build.ts', import.meta.url),
  ),
  'virtual:affordances-md/astro': fileURLToPath(new URL('test/astro-build.ts', import.meta.url)),
  'astro/fetch': fileURLToPath(new URL('test/astro-fetch.ts', import.meta.url)),
  'virtual:affordances-md/sveltekit': fileURLToPath(
    new URL('test/sveltekit-modules.ts', import.meta.url),
  ),
  '$app/manifest': fileURLToPath(new URL('test/sveltekit-modules.ts', import.meta.url)),
  '$app/env': fileURLToPath(new URL('test/sveltekit-modules.ts', import.meta.url)),
}

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'core',
          setupFiles: ['test/core-path.ts'],
          // vitest.frameworks.config.ts runs these, under astro's vite config
          exclude: ['test/frameworks/**', '**/node_modules/**'],
        },
      },
      // the same suite on the tree pipeline; md-core's own tests choose their paths, so they run once
      {
        resolve: { alias },
        test: {
          name: 'tree',
          setupFiles: ['test/tree-path.ts'],
          exclude: ['test/convert/core/**', 'test/frameworks/**', '**/node_modules/**'],
        },
      },
    ],
  },
})
