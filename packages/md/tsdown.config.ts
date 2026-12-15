import { defineConfig } from 'tsdown'
import base from '../../tsdown.config.ts'

export default defineConfig({
  ...base,
  entry: {
    index: 'src/index.ts',
    react: 'src/react/index.ts',
    'react-client': 'src/react/client.ts',
    vue: 'src/vue/index.ts',
    client: 'src/client.ts',
    next: 'src/next/index.ts',
    'next-llms': 'src/next/llms.ts',
    'next-llms-full': 'src/next/llms-full.ts',
    'next-proxy': 'src/next/proxy.ts',
    cli: 'src/cli.ts',
    routes: 'src/next/markdown-routes.ts',
    server: 'src/server/index.ts',
    'tanstack-start': 'src/tanstack-start/index.ts',
    'tanstack-start-vite': 'src/tanstack-start/vite.ts',
    astro: 'src/astro-integration/index.ts',
    'astro-middleware': 'src/astro-integration/middleware.ts',
    'astro-llms': 'src/astro-integration/llms.ts',
    'astro-endpoint': 'src/astro-integration/endpoint.ts',
    sveltekit: 'src/sveltekit/index.ts',
    'sveltekit-vite': 'src/sveltekit/vite.ts',
    nuxt: 'src/nuxt/index.ts',
    'nuxt-server': 'src/nuxt/server.ts',
    'nuxt-middleware': 'src/nuxt/middleware.ts',
    'nuxt-plugin': 'src/nuxt/plugin.ts',
  },
  // the handler's routes import stays a package import, so the app's alias can replace it; tanstack-start's build
  // module is the app's, from md()'s vite plugin
  external: [
    '@affordances/md/routes',
    'virtual:affordances-md/tanstack-start',
    'virtual:affordances-md/astro',
    'astro/fetch',
    'virtual:affordances-md/sveltekit',
    '#affordances-md/nuxt',
    'nitropack/runtime',
    '$app/manifest',
    '$app/env',
  ],
})
