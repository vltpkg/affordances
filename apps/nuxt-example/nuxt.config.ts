import tailwindcss from '@tailwindcss/vite'

// create-nuxt's minimal template, with tailwind 4 through its vite plugin (tailwind's nuxt guide) and the
// default node-server preset, served with node .output/server/index.mjs
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  devServer: { port: 3006 },
  // each page's markdown at its own url (/cart.md, or Accept: text/markdown), its Link, and a prerendered page's twin;
  // then each page's graph (its <page>.state.server.ts and <page>.actions.server.ts) at its own url
  modules: [
    ['@affordances/md/nuxt', { site: 'http://localhost:3006' }],
    ['@affordances/nuxt', { name: 'Acme Store' }],
  ],
  css: ['~/assets/css/main.css'],
  // the one prerendered page, so md reads both page kinds; every other page renders per request. nitro doesn't follow
  // its links, so the footer's links to a shop's own pages, which the demo doesn't build, aren't fetched
  routeRules: { '/pages/about': { prerender: true } },
  // vue 3.5's compiler doesn't know <search> as an html element, and a tag it can't resolve is dropped from the
  // production server render without a warning; this keeps it an element, as react and svelte render it
  vue: { compilerOptions: { isCustomElement: (tag) => tag === 'search' } },
  vite: { plugins: [tailwindcss()] },
  app: {
    head: {
      htmlAttrs: { lang: 'en', class: 'h-full antialiased' },
      bodyAttrs: { class: 'text-body flex min-h-full flex-col' },
      title: 'Acme Store',
      meta: [
        {
          name: 'description',
          content: 'Studio goods in small runs. A demo store that agents can operate.',
        },
      ],
      script: [
        {
          // apps/example's ThemeProvider (next-themes) sets data-theme from the system before paint; this does the same
          innerHTML: `const scheme = matchMedia('(prefers-color-scheme: dark)')
const apply = () => document.documentElement.setAttribute('data-theme', scheme.matches ? 'dark' : 'light')
apply()
scheme.addEventListener('change', apply)`,
        },
      ],
    },
  },
})
