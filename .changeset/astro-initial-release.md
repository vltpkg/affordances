---
'@affordances/astro': minor
---

Add `@affordances/astro`, Affordances on Astro: `affordances()` in astro.config's integrations.

- **Each on-demand page's graph** is answered at its own URL, along with agent calls to its actions and
  `/.well-known/affordances.json`. Its HTML gets the graph's `Link`.
- **A page's graph** is the `_<page>.state.ts` and `_<page>.actions.ts` beside it. A prerendered page with one fails
  the build, naming the fix.
- **UI mode:** a page's own call runs as the person's, for actions declared `ui: true`, from the site's own origin.
  That's `origin`, then `AFFORDANCES_ORIGIN`, then astro.config's `site`, else the request's URL. `origin: false`
  ignores `site`.
- **`context()`** gives an action's `run` Astro's context, its cookies included, through AsyncLocalStorage
  (on Workers, Node.js compatibility: the `nodejs_compat` flag, or a compatibility date from 2026-08-04).
