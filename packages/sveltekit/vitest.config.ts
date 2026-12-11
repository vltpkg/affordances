import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// kit's $app/server and the module the plugin would give the handle: modules the tests fill in
const modules = fileURLToPath(new URL('test/kit-modules.ts', import.meta.url))
export default defineConfig({
  resolve: { alias: { '$app/server': modules, 'virtual:affordances/sveltekit': modules } },
})
