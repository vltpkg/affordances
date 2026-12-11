import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: ['src/index.ts', 'src/server.ts', 'src/vite.ts'],
  // the app's graph files and options, from the vite plugin's module, and kit's own $app modules; the plugin runs in
  // node at build time
  external: ['virtual:affordances/sveltekit', /^\$app\//, '@sveltejs/kit', /^node:/],
})
