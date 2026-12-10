import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: ['src/index.ts', 'src/server.ts', 'src/vite.ts'],
  // the app's manifest, from the vite plugin; the plugin runs in node at build time, where the app's install has the
  // rest. the middleware stays platform-neutral
  external: ['virtual:affordances/tanstack-start', /^node:/, 'oxc-parser'],
})
