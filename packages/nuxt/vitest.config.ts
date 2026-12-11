import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// the module's virtual module and nitro's runtime config: a module the tests fill in
const modules = fileURLToPath(new URL('test/nitro-modules.ts', import.meta.url))
export default defineConfig({
  resolve: { alias: { '#affordances/nuxt': modules, 'nitropack/runtime': modules } },
})
