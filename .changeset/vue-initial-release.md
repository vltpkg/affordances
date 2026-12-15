---
'@affordances/vue': minor
---

New package: `@affordances/vue`, Affordances for Vue, with the same names and props as `@affordances/react`. `<AffordancesProvider path onDelta confirm>` loads the current page's graph and registers each available action as a WebMCP tool, connecting only once mounted, so the server render fetches nothing. `useAffordances()` returns `graph` and `lastDelta` as read-only shallow refs, plus `call` and `refresh`; a person's control calls an action declared `ui: true` with `{ via: 'ui' }`. `<Affordance name input>` and `v-bind="affordance(name, input)"` mark controls, and `<AffordancesDevtools>` from `@affordances/vue/dev` outlines them in development. The components are render functions, so no SFC build is needed. It's built on `@affordances/client`, and `vue` is a peer dependency.
