# @affordances/tanstack-start

Affordances for TanStack Start: each page's graph at its own URL, agent calls to its actions, and a page's own
buttons calling the same actions in UI mode.

```ts
// vite.config.ts
import { affordances } from '@affordances/tanstack-start/vite'

export default defineConfig({
  plugins: [tanstackStart(), affordances({ name: 'Store' }), viteReact()],
})
```

```ts
// src/start.ts
import { affordances } from '@affordances/tanstack-start/server'
import { createMiddleware, createStart } from '@tanstack/react-start'

const graph = createMiddleware({ type: 'request' }).server(affordances())

export const startInstance = createStart(() => ({ requestMiddleware: [graph] }))
```

A route's state and actions sit beside its route file, with the router's `-` ignore prefix: `routes/cart.tsx` takes
`routes/-cart.state.ts` and `routes/-cart.actions.ts`, built with `defineState` and `defineAction` from
`createAffordances({ auth })`.

Set `AFFORDANCES_ORIGIN` (or `affordances({ origin })`) to the site's public URL. It's needed behind a proxy that
rewrites `Host`, and wanted on a server a private network can reach.
