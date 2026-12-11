import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: ['src/index.ts', 'src/middleware.ts'],
  // the app's manifest and options, from the integration's vite plugin; the integration runs in node at build time
  external: ['virtual:affordances/astro', /^node:/],
})
