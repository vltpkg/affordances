---
'@affordances/core': minor
'@affordances/next': minor
---

The handler has a UI mode, so a page's own button can call an action over HTTP the way a Next.js server action does. A call that sends `x-affordances-via: ui` runs in UI mode only when the browser says it came from the site's own pages: `Sec-Fetch-Site: same-origin`, or, without that header, an `Origin` that's the site's own. Anything else, `allowedOrigins` included, runs under the agent rules as before. In UI mode any of the route's actions runs as the caller, with `ctx.via` set to `'ui'`, and expose, guards, `confirm` and the rate limit don't apply. Its answer is the same delta, which lists exposed actions only. Every POST response says which mode it ran in, in `x-affordances-via`. The new `origin` option names the site's own origin, such as its public URL behind a proxy. When it's set, UI mode and the cookie `Origin` check compare a call's `Origin` with it, not with the request URL. No forwarded header is read. `@affordances/next`'s route handler gains UI mode and the `origin` option. Agent calls are unchanged, apart from the new response header.
