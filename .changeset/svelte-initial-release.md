---
'@affordances/svelte': minor
---

New package: `@affordances/svelte`, Affordances for Svelte 5, with the same names and props as `@affordances/react`. `<AffordancesProvider path onDelta confirm>` loads the current page's graph and registers each available action as a WebMCP tool, connecting only once mounted, so the server render fetches nothing. `getAffordances()` (Svelte's name for a context getter) returns `graph` and `lastDelta` as reactive getters, plus `call`, `refresh` and a store-contract `subscribe`; a person's control calls an action declared `ui: true` with `{ via: 'ui' }`. `<Affordance name input>` and `{...affordance(name, input)}` mark controls, and `<AffordancesDevtools>` from `@affordances/svelte/dev` outlines them in development. It ships `.svelte` files built with `@affordances/client`, and `svelte` 5.40 or later (for `createContext`) is a peer dependency.
