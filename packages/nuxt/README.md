# @affordances/nuxt

Affordances for Nuxt, as a module: each on-demand page's graph at its own URL, agent calls to its actions, and a page's
own calls in UI mode.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ modules: [['@affordances/nuxt', { name: 'Acme Store' }]] })

// server/lib/affordances.ts
import { createAffordances } from '@affordances/nuxt/runtime'
export const { defineAction, defineState } = createAffordances({ auth })
```

A page's graph is the `<page>.state.server.ts` and `<page>.actions.server.ts` beside its `.vue`. They run on the
server only: the module keeps them out of Nuxt's routes, and the build fails if client code imports one. A page reads
its state with `usePageState()`, and an action's `run` reaches the request's h3 event through `context()`. The page
must render on demand.

On Cloudflare Workers, `context()` needs Node.js compatibility at build time: `nitro: { cloudflare: { nodeCompat: true } }`
in `nuxt.config`, a wrangler config with the `nodejs_compat` flag, or a compatibility date from 2026-08-04. Without it,
Nitro builds in a stand-in that keeps no request across an `await`, and `context()` says so.
