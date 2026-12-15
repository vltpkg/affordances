---
'@affordances/md': minor
---

Add `@affordances/md/tanstack-start`, md on TanStack Start. Add `md()` from `@affordances/md/tanstack-start/vite` to the Vite config, and wrap the server entry's fetch: `createServerEntry({ fetch: withMd(handler.fetch) })`. Each page gets its twin (`/x.md`, or `Accept: text/markdown` at its own URL) and its `Link` header. The page renders in process, through the app's own fetch, so a page gated in request middleware, `beforeLoad` or a loader is gated for its Markdown too. `createLlmsTxtHandler` and `createLlmsFullHandler` serve `llms.txt` and `llms-full.txt` from server routes. `md()` takes `link`, `exclude`, `literalMd` and `aliases`, as on Next.js; a route's `markdown.ts` is Next.js only for now.
