import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

// the components compiled by svelte's plugin: mounted in a dom (svelte's browser build), and rendered on the server
export default defineConfig({
  plugins: [svelte()],
  test: {
    projects: [
      {
        extends: true,
        resolve: { conditions: ['browser'] },
        test: { name: 'dom', environment: 'happy-dom', include: ['test/**/*.dom.test.ts'] },
      },
      { extends: true, test: { name: 'ssr', include: ['test/**/*.ssr.test.ts'] } },
    ],
  },
})
