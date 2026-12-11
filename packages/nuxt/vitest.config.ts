import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// the module's virtual module, nitro's runtime config and nuxt's composables: a module the tests fill in
const modules = fileURLToPath(new URL('test/nitro-modules.ts', import.meta.url))
export default defineConfig({
  resolve: {
    alias: { '#affordances/nuxt': modules, 'nitropack/runtime': modules, '#app': modules },
  },
})
