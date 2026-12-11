import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// the module the integration would give the middleware: one the tests fill in
export default defineConfig({
  resolve: {
    alias: {
      'virtual:affordances/astro': fileURLToPath(new URL('test/astro-build.ts', import.meta.url)),
    },
  },
})
