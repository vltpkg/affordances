---
'@affordances/md': minor
---

Add `@affordances/md/nuxt`, md on Nuxt, as a module: `modules: ['@affordances/md/nuxt']` in `nuxt.config`.

- **Pages rendered on demand:** md's server middleware answers each page's twin at its own URL, and a Nitro plugin gives its HTML a `Link` header and a `<link rel="alternate">` in its head. The page renders through Nitro's `localFetch`, in process, so a gate in your server middleware or route middleware holds for its Markdown too.
- **Prerendered pages:** each prerendered page's twin is prerendered beside it, and the page's own route rule gets its `Link` header.
- **The llms files:** `createLlmsTxtHandler` and `createLlmsFullHandler` from `@affordances/md/nuxt/server` serve `llms.txt` and `llms-full.txt` from server routes, rendering every page without the caller's cookies.
- **Options:** the module takes `link`, `exclude`, `literalMd` and `aliases`. A route's `markdown.ts` is Next.js only for now, and Nuxt's opt-in Nitro 3 isn't supported yet.
