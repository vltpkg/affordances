---
'@affordances/sveltekit': minor
---

Add `@affordances/sveltekit`, Affordances on SvelteKit: `affordances()` from `@affordances/sveltekit/vite` beside `sveltekit()`, and `affordancesHandle()` from `@affordances/sveltekit/server` in `hooks.server.ts`'s `sequence()`.

- **Each on-demand page's graph** is answered at its own URL, along with agent calls to its actions and `/.well-known/affordances.json`. Its HTML gets the graph's `Link`.
- **A page's graph** is the `state.server.ts` and `actions.server.ts` in its route's folder. A prerendered page with one fails the build, naming the fix.
- **`formAction(action)`** runs an action as a kit form action, the no-JS path: the form's fields are its input, `fail()` carries the error, and `redirect()` is kit's 303. Kit's CSRF check guards it.
- **UI mode** applies to a page's own client-side calls, for actions declared `ui: true`, from the site's own origin: `origin`, then `AFFORDANCES_ORIGIN`, then `paths.origin`, else the request's URL.
