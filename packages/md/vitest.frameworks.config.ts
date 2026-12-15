import { getViteConfig } from 'astro/config'

// the markers rendered by each framework's own renderer. astro's container needs astro's vite config, so these run
// apart from the suite (vitest.config.ts)
export default getViteConfig({ test: { include: ['test/frameworks/**/*.test.ts'] } })
