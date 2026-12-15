---
'@affordances/nuxt': minor
---

Add `@affordances/nuxt`, Affordances on Nuxt, as a module: `modules: [['@affordances/nuxt', { name }]]`, with no other line.

- **Each on-demand page's graph** is answered at its own URL, along with agent calls to its actions and `/.well-known/affordances.json`. Its HTML gets the graph's `Link`.
- **A page's graph** is the `<page>.state.server.ts` and `<page>.actions.server.ts` beside its `.vue`.
  - They're never Nuxt routes.
  - A client import of one fails the build.
  - A prerendered page with one fails the build, naming the fix.
- **`usePageState()`** reads a page's state from its own graph, during SSR too. `refreshPageState()` refreshes it after a call.
- **`createAffordances({ auth })` and `context()`** come from `@affordances/nuxt/runtime`, with the request's h3 event.
- **UI mode** applies to a page's own calls, for actions declared `ui: true`, from the site's own origin: `origin`, then `AFFORDANCES_ORIGIN`, then `runtimeConfig.public.siteUrl` (`NUXT_PUBLIC_SITE_URL`), else the request's URL. Nuxt has no form actions, so a page's calls go to the endpoint.
