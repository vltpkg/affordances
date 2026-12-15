# @affordances/sveltekit

Affordances for SvelteKit: each on-demand page's graph at its own URL, agent calls to its actions, a page's own
client-side calls in UI mode, and form actions, the no-JS path.

```ts
// vite.config.ts
import { affordances } from '@affordances/sveltekit/vite'
export default defineConfig({ plugins: [sveltekit({ … }), affordances({ name: 'Acme Store' })] })

// src/hooks.server.ts
import { affordancesHandle } from '@affordances/sveltekit/server'
export const handle = sequence(affordancesHandle())

// src/routes/products/[slug]/+page.server.ts
import { formAction } from '@affordances/sveltekit'
import { addToCart } from './actions.server'
export const actions = { addToCart: formAction(addToCart) }
```

A page's graph is the `state.server.ts` and `actions.server.ts` in its route's folder. The page must render on demand.
An action's `run` reaches kit's cookies through `getRequestEvent()`.
