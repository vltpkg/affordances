import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: ['src/index.ts', 'src/codegen.ts'],
  // codegen runs in node at build time, where the app's install has these; the rest stays platform-neutral
  external: [/^node:/, 'oxc-parser'],
})
