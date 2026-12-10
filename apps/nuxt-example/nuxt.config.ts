import tailwindcss from '@tailwindcss/vite'

// create-nuxt's minimal template, with tailwind 4 through its vite plugin (tailwind's nuxt guide) and the
// default node-server preset, served with node .output/server/index.mjs
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  devServer: { port: 3006 },
  css: ['~/assets/css/main.css'],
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
