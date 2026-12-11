import { svelte } from '@sveltejs/vite-plugin-svelte'
import { getViteConfig } from 'astro/config'

// the markers rendered by each framework's own renderer. astro's container needs astro's vite config, and svelte's
// components its vite plugin, so these run apart from the suite (vitest.config.ts)
export default getViteConfig({
  plugins: [svelte()],
  test: { include: ['test/frameworks/**/*.test.ts'] },
})
