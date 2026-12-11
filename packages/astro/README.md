# @affordances/astro

Affordances for Astro: each on-demand page's graph at its own URL, agent calls to its actions, and a page's own
buttons calling the same actions in UI mode.

```js
// astro.config.mjs
import { affordances } from '@affordances/astro/integration'

export default defineConfig({ integrations: [affordances({ name: 'Acme Store' })] })
```

A page's graph is the `_<page>.state.ts` and `_<page>.actions.ts` beside it (`src/pages/_cart.state.ts` for
`src/pages/cart.astro`). The page must render on demand (`export const prerender = false`). An action's `run` reaches
Astro's context, its cookies included, through `context()`. On Cloudflare Workers that needs Node.js compatibility:
the `nodejs_compat` flag, or a compatibility date from 2026-08-04, where it's on by default (`@astrojs/cloudflare`
writes a current date).
