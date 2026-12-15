import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: [
    'src/index.ts',
    'src/runtime.ts',
    'src/middleware.ts',
    'src/plugin.ts',
    'src/page-state.ts',
  ],
  // the app's graph files and options, from the module's virtual module; nitro's and nuxt's own runtimes and h3, which
  // the app's server bundles; the module runs in node at config load
  external: ['#affordances/nuxt', '#app', 'nitropack/runtime', 'h3', /^node:/],
})
