import { md } from '@affordances/md/tanstack-start/vite'
import { affordances } from '@affordances/tanstack-start/vite'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

// nitro builds the node server in .output; react's plugin has to come after start's
export default defineConfig(({ command }) => ({
  server: { port: 3002 },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    nitro(),
    tanstackStart(),
    md(),
    affordances({ name: 'Acme Store' }),
    viteReact(),
  ],
  // the ui kit's deps (base-ui's use-sync-external-store) require('react') from CommonJS; left external,
  // that require survives nitro's bundle and loads a second react at runtime, so the build bundles every dep.
  // dev runs deps in node, where there's one react, and its module runner can't run CommonJS react
  ...(command === 'build' && { ssr: { noExternal: true } }),
}))
