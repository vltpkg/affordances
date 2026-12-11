---
'@affordances/md': minor
---

Add `@affordances/md/sveltekit`, md on SvelteKit: `md()` from `@affordances/md/sveltekit/vite` in the Vite config, and `mdHandle()` first in `hooks.server.ts`'s `sequence()`.

- **Pages rendered on demand:** md answers each page's twin at its own URL and gives its HTML a `Link` header and a `<link rel="alternate">` in its head. The page renders through `event.fetch`, in process, so a gate in a handle or a load holds for its Markdown too.
- **Prerendered pages:** SvelteKit's crawler follows that `<link>` and writes the twin at build. With `prerender.crawl: false`, list the twins in `prerender.entries`.
- **No network:** md never asks `event.fetch` for a prerendered or unmatched URL, which SvelteKit would answer over the network.
- **The llms files:** `createLlmsTxtHandler` and `createLlmsFullHandler` serve `llms.txt` and `llms-full.txt` from `+server.ts` routes.
- **Options:** `md()` takes `link`, `exclude`, `literalMd`, `aliases` and `assets`. A route's `markdown.ts` is Next.js only for now.
