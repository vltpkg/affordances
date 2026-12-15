---
'@affordances/tanstack-start': minor
---

Add `@affordances/tanstack-start`, Affordances on TanStack Start: `affordances()` from `@affordances/tanstack-start/vite` beside `tanstackStart()`, and `affordances()` from `@affordances/tanstack-start/server` as a request middleware in `src/start.ts`.

- **Each page's graph** is answered at its own URL, along with agent calls to its actions and `/.well-known/affordances.json`. Its HTML gets the graph's `Link`.
- **A route's graph** is the `-<route>.state.ts` and `-<route>.actions.ts` beside its route file, with the router's `-` ignore prefix, built with `defineState` and `defineAction` from `createAffordances({ auth })`.
- **UI mode:** a page's own call runs as the person's, for actions declared `ui: true`, from the site's own origin. That's `affordances({ origin })`, then `AFFORDANCES_ORIGIN`, else the request's URL.
